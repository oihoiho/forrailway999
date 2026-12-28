import * as THREE from 'three';
import { BASE_Z, FOV, buildFormations, getViewExtents } from './formations';
import { mulberry32, noise3 } from './noise';
import {
  clamp01,
  getCameraAt,
  getLighting,
  getSceneIndex,
  getSegment,
  smoothstep,
  type FormationId,
  type TransitionStyle,
} from './timeline';

export interface EngineCallbacks {
  onProgress?: (p: number, velocity: number, dt: number) => void;
  onScene?: (scene: number) => void;
  onError?: (error: unknown) => void;
}

interface EngineConfig {
  canvas: HTMLCanvasElement;
  track: HTMLElement;
  reducedMotion: boolean;
  callbacks?: EngineCallbacks;
}

const STAGGER: Record<TransitionStyle, number> = {
  hold: 0,
  converge: 0.34,
  explode: 0.2,
  stream: 0.3,
  vortex: 0.26,
  flow: 0.24,
  construct: 0.42,
};

const DAMPING = 8.2;

function pickParticleCount(width: number, reduced: boolean): number {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 8;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  let count: number;
  if (width < 520) count = 7400;
  else if (width < 900 || coarse) count = 9600;
  else count = 17000;
  if (cores <= 4 || memory <= 4) count = Math.min(count, width < 520 ? 6000 : 8600);
  if (reduced) count = Math.min(count, width < 520 ? 3800 : 5200);
  return count;
}

function pointVertexShader(halo: boolean): string {
  return `
    attribute vec2 aSeed;
    attribute float aSize;
    attribute float aTint;
    uniform float uPixelRatio;
    uniform float uPointScale;
    uniform float uBrightness;
    uniform float uOpacity;
    uniform float uFlash;
    varying float vAlpha;
    varying vec3 vColor;

    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float dist = max(0.25, -mv.z);
      float fog = clamp(1.0 - (dist - 10.0) / 58.0, 0.0, 1.0);
      float size = aSize * ${halo ? '5.4' : '1.0'};
      float psize = size * uPointScale * uPixelRatio / dist;
      psize *= 1.0 + 0.09 * sin(aSeed.x * 31.0 + aSeed.y * 9.0);
      gl_PointSize = clamp(psize, 0.8, ${halo ? '150.0' : '72.0'});
      gl_Position = projectionMatrix * mv;

      float twinkle = 0.86 + 0.14 * sin(aSeed.x * 41.0 + aSeed.y * 17.0);
      float baseAlpha = ${halo ? '0.11' : 'aTint * twinkle'};
      vAlpha = clamp(fog * uOpacity * baseAlpha, 0.0, 1.0);
      vec3 cool = vec3(0.82, 0.86, 0.94);
      vec3 warm = vec3(1.0, 0.985, 0.96);
      vColor = mix(cool, warm, aSeed.y) * (uBrightness * (1.0 + uFlash * 1.25));
    }
  `;
}

function pointFragmentShader(halo: boolean): string {
  return `
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float r = length(c);
      if (r > 0.5) discard;
      float core = smoothstep(0.5, 0.0, r);
      float shape = pow(core, ${halo ? '2.5' : '1.2'});
      gl_FragColor = vec4(vColor, vAlpha * shape);
    }
  `;
}

const trailVertexShader = `
  attribute float aTrail;
  uniform float uDotScale;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(0.25, -mv.z);
    float fog = clamp(1.0 - (dist - 10.0) / 58.0, 0.0, 1.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = clamp(aTrail * uDotScale * uOpacity * fog, 0.0, 1.0);
  }
`;

const trailFragmentShader = `
  varying float vAlpha;
  void main() {
    gl_FragColor = vec4(vec3(0.78, 0.84, 0.94), vAlpha);
  }
`;

export class ParticleEngine {
  private canvas: HTMLCanvasElement;
  private track: HTMLElement;
  private callbacks: EngineCallbacks;
  private root: HTMLElement;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private points!: THREE.Points;
  private halo!: THREE.Points;
  private trails!: THREE.LineSegments;
  private geometry!: THREE.BufferGeometry;
  private trailGeometry!: THREE.BufferGeometry;
  private materials: THREE.Material[] = [];

  private uPixelRatio = { value: 1 };
  private uPointScale = { value: 31 };
  private uBrightness = { value: 1 };
  private uOpacity = { value: 1 };
  private uFlash = { value: 0 };
  private uTrail = { value: 0.75 };

  private count = 0;
  private formations!: Record<FormationId, Float32Array>;

  private pos!: Float32Array;
  private vel!: Float32Array;
  private seedA!: Float32Array;
  private seedB!: Float32Array;
  private sizes!: Float32Array;
  private tints!: Float32Array;

  private posAttr!: THREE.BufferAttribute;
  private linePosAttr!: THREE.BufferAttribute;
  private trailAttr!: THREE.BufferAttribute;

  private visW = 22;
  private visH = 12.6;
  private aspect = 1.7;
  private basePR = 1;
  private pointBoost = 1;
  private quality = 1;
  private qualityDrops = 0;

  private builtW = 0;
  private builtH = 0;
  private builtAspect = 0;
  private builtNarrow = false;

  private p = 0;
  private pTarget = 0;
  private time = 0;
  private lastTime = 0;
  private raf = 0;
  private scrollRange = 1;
  private destroyed = false;
  private started = false;
  private isReduced: boolean;
  private sceneIndex = -1;
  private revealed = false;

  private pointerX = 0;
  private pointerY = 0;
  private pointerActive = false;
  private reduced: boolean;

  private frameMsAvg = 16.7;
  private qualityFrames = 0;
  private rebuildTimer = 0;
  private rafPaused = false;

  constructor(config: EngineConfig) {
    this.canvas = config.canvas;
    this.track = config.track;
    this.callbacks = config.callbacks ?? {};
    this.reduced = config.reducedMotion;
    this.isReduced = config.reducedMotion;
    this.root = document.documentElement;
  }

  async start(): Promise<void> {
    if (this.started || this.destroyed) return;
    this.started = true;

    try {
      if (document.fonts?.load) {
        const fontLoads = Promise.all([
          document.fonts.load('700 100px "Instrument Sans Variable"'),
          document.fonts.load('700 100px "Instrument Sans"'),
        ]).then(() => document.fonts.ready);
        const timeout = new Promise<void>((resolve) => {
          window.setTimeout(resolve, 2400);
        });
        await Promise.race([fontLoads, timeout]);
      }
      if (this.destroyed) return;

      this.setupRenderer();
      this.applyRenderSize();
      this.count = pickParticleCount(window.innerWidth, this.reduced);
      this.buildParticles();
      this.rebuildFormations();
      this.bindEvents();

      this.pTarget = clamp01(window.scrollY / this.scrollRange);
      this.p = this.pTarget;
      this.snapToTimeline();
      this.lastTime = performance.now();
      this.root.dataset.filmReady = 'true';
      this.raf = requestAnimationFrame(this.frame);
    } catch (error) {
      this.root.dataset.filmFailed = 'true';
      this.callbacks.onError?.(error);
    }
  }

  setReducedMotion(value: boolean): void {
    this.reduced = value;
    this.isReduced = value;
  }

  private setupRenderer(): void {
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: false,
        alpha: false,
        depth: true,
        stencil: false,
        powerPreference: 'high-performance',
      });
    } catch (error) {
      throw new Error(`WebGL is unavailable: ${String(error)}`);
    }
    this.renderer = renderer;
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.autoClear = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 220);
    this.camera.position.set(0, 0, BASE_Z);
  }

  private applyRenderSize(): void {
    if (!this.renderer) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.aspect = w / h;
    const ext = getViewExtents(Math.max(0.38, this.aspect));
    this.visW = ext.visW;
    this.visH = ext.visH;
    this.camera.aspect = this.aspect;
    this.camera.fov = FOV;
    this.camera.updateProjectionMatrix();

    const dprCap = w < 760 ? 1.75 : 2;
    // Keep the dot-to-letter ratio consistent: glyphs are smaller on phones,
    // so the particles must be finer as well.
    this.uPointScale.value = 31 * (w < 520 ? 0.6 : w < 760 ? 0.7 : w < 1100 ? 0.85 : 1);
    // Finer points cover less area, so phones get a small brightness lift.
    this.pointBoost = w < 520 ? 1.3 : w < 760 ? 1.2 : w < 1100 ? 1.08 : 1;
    if (this.reduced) this.pointBoost *= 1.18;
    this.basePR = Math.min(window.devicePixelRatio || 1, dprCap);
    this.renderer.setPixelRatio(this.basePR * this.quality);
    this.renderer.setSize(w, h, false);
    this.uPixelRatio.value = this.basePR * this.quality;

    // Progress 1.0 is the moment the portfolio hero reaches the top of the viewport.
    this.scrollRange = Math.max(1, this.track.offsetHeight);
  }

  private buildParticles(): void {
    const count = this.count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.seedA = new Float32Array(count);
    this.seedB = new Float32Array(count);
    this.sizes = new Float32Array(count);
    this.tints = new Float32Array(count);

    const rng = mulberry32(417218);
    const seedVec = new Float32Array(count * 2);
    for (let i = 0; i < count; i += 1) {
      const a = rng();
      const b = rng();
      this.seedA[i] = a;
      this.seedB[i] = b;
      seedVec[i * 2] = a;
      seedVec[i * 2 + 1] = b;
      // Slightly larger particles for the environment edges, fine dust for type.
      this.sizes[i] = 0.58 + Math.pow(rng(), 1.65) * 0.82;
      this.tints[i] = 0.7 + rng() * 0.3;
    }

    const geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.pos, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', posAttr);
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seedVec, 2));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geometry.setAttribute('aTint', new THREE.BufferAttribute(this.tints, 1));
    this.geometry = geometry;
    this.posAttr = posAttr;

    const dotMaterial = new THREE.ShaderMaterial({
      vertexShader: pointVertexShader(false),
      fragmentShader: pointFragmentShader(false),
      uniforms: {
        uPixelRatio: this.uPixelRatio,
        uPointScale: this.uPointScale,
        uBrightness: this.uBrightness,
        uOpacity: this.uOpacity,
        uFlash: this.uFlash,
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const haloMaterial = new THREE.ShaderMaterial({
      vertexShader: pointVertexShader(true),
      fragmentShader: pointFragmentShader(true),
      uniforms: {
        uPixelRatio: this.uPixelRatio,
        uPointScale: this.uPointScale,
        uBrightness: this.uBrightness,
        uOpacity: this.uOpacity,
        uFlash: this.uFlash,
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.materials.push(dotMaterial, haloMaterial);

    this.halo = new THREE.Points(geometry, haloMaterial);
    this.points = new THREE.Points(geometry, dotMaterial);
    this.halo.frustumCulled = false;
    this.points.frustumCulled = false;
    this.scene.add(this.halo);
    this.scene.add(this.points);

    // Velocity trails, drawn as additive line segments behind moving particles.
    const linePositions = new Float32Array(count * 2 * 3);
    const trailValues = new Float32Array(count * 2);
    const trailGeometry = new THREE.BufferGeometry();
    const linePosAttr = new THREE.BufferAttribute(linePositions, 3);
    linePosAttr.setUsage(THREE.DynamicDrawUsage);
    const trailAttr = new THREE.BufferAttribute(trailValues, 1);
    trailAttr.setUsage(THREE.DynamicDrawUsage);
    trailGeometry.setAttribute('position', linePosAttr);
    trailGeometry.setAttribute('aTrail', trailAttr);

    const trailMaterial = new THREE.ShaderMaterial({
      vertexShader: trailVertexShader,
      fragmentShader: trailFragmentShader,
      uniforms: {
        uDotScale: this.uTrail,
        uOpacity: this.uOpacity,
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.materials.push(trailMaterial);
    this.trailGeometry = trailGeometry;
    this.linePosAttr = linePosAttr;
    this.trailAttr = trailAttr;
    this.trails = new THREE.LineSegments(trailGeometry, trailMaterial);
    this.trails.frustumCulled = false;
    this.scene.add(this.trails);
  }

  private rebuildFormations(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.formations = buildFormations(this.count, w, h, this.reduced);
    this.builtW = w;
    this.builtH = h;
    this.builtAspect = w / h;
    this.builtNarrow = this.builtAspect < 0.82;
  }

  private snapToTimeline(): void {
    const seg = getSegment(this.p);
    const A = this.formations[seg.a];
    const B = this.formations[seg.b];
    const t = smoothstep(0, 1, seg.t);
    for (let i = 0; i < this.count * 3; i += 1) {
      this.pos[i] = A[i] + (B[i] - A[i]) * t;
    }
    this.vel.fill(0);
    this.trailAttr.array.fill(0);
    this.trailAttr.needsUpdate = true;
    this.updateBuffers();
  }

  private updateBuffers(): void {
    this.posAttr.needsUpdate = true;
    this.linePosAttr.needsUpdate = true;
    this.trailAttr.needsUpdate = true;
  }

  /* ----------------------------- events ----------------------------- */

  private handleResize = (): void => {
    if (!this.renderer || this.destroyed) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.applyRenderSize();
    const aspect = w / Math.max(1, h);
    const narrow = aspect < 0.82;
    const needsRebuild =
      Math.abs(w - this.builtW) > 6 ||
      narrow !== this.builtNarrow ||
      Math.abs(aspect - this.builtAspect) > 0.2;
    if (needsRebuild) {
      window.clearTimeout(this.rebuildTimer);
      this.rebuildTimer = window.setTimeout(() => {
        if (this.destroyed) return;
        this.applyRenderSize();
        this.rebuildFormations();
        this.snapToTimeline();
      }, 240);
    }
  };

  private handleOrientation = (): void => {
    window.setTimeout(() => this.handleResize(), 120);
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.reduced) return;
    if (event.pointerType === 'touch') {
      this.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      this.pointerY = -((event.clientY / window.innerHeight) * 2 - 1);
      this.pointerActive = true;
      return;
    }
    this.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
    this.pointerY = -((event.clientY / window.innerHeight) * 2 - 1);
    this.pointerActive = true;
  };

  private handlePointerEnd = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') this.pointerActive = false;
  };

  private handlePointerLeave = (): void => {
    this.pointerActive = false;
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.rafPaused = true;
    } else {
      this.rafPaused = false;
      this.lastTime = performance.now();
    }
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.rafPaused = true;
  };

  private handleContextRestored = (): void => {
    this.rafPaused = false;
    this.lastTime = performance.now();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleOrientation, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerup', this.handlePointerEnd, { passive: true });
    window.addEventListener('pointercancel', this.handlePointerEnd, { passive: true });
    document.addEventListener('pointerleave', this.handlePointerLeave, { passive: true });
    window.addEventListener('blur', this.handlePointerLeave, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientation);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerEnd);
    window.removeEventListener('pointercancel', this.handlePointerEnd);
    document.removeEventListener('pointerleave', this.handlePointerLeave);
    window.removeEventListener('blur', this.handlePointerLeave);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored, false);
  }

  /* ----------------------------- physics ---------------------------- */

  private burst(strength: number, towardCamera: number): void {
    const { pos, vel, seedA, seedB } = this;
    for (let i = 0; i < this.count; i += 1) {
      const o = i * 3;
      const x = pos[o];
      const y = pos[o + 1] * 1.15;
      const len = Math.hypot(x, y) + 0.25;
      const radial = strength * (0.36 + seedB[i] * 0.9);
      vel[o] += (x / len) * radial + (seedB[i] - 0.5) * strength * 0.35;
      vel[o + 1] += (y / len) * radial * 0.82 + (seedA[i] - 0.5) * strength * 0.3;
      vel[o + 2] += towardCamera * strength * (0.3 + seedA[i] * 0.9) + (seedB[i] - 0.5) * strength * 0.4;
    }
  }

  private stepPhysics(p: number, dt: number, velocity: number): void {
    const seg = getSegment(p);
    const A = this.formations[seg.a];
    const B = this.formations[seg.b];
    const light = getLighting(p, this.reduced);
    const style = seg.style;
    const isHold = style === 'hold';
    const globalEase = smoothstep(0, 1, seg.t);
    const waveMix = (seg.a === 'wave' ? 1 - globalEase : 0) + (seg.b === 'wave' ? globalEase : 0);
    const streamMix = (seg.a === 'streams' ? 1 - globalEase : 0) + (seg.b === 'streams' ? globalEase : 0);
    const scatterMix = (seg.a === 'scatter' ? 1 - globalEase : 0) + (seg.b === 'scatter' ? globalEase : 0);

    const reduced = this.reduced;
    const t = reduced ? 0 : this.time;
    const motion = reduced ? 0.2 : 1;
    const staggerAmt = STAGGER[style] ?? 0.24;
    const invStagger = 1 / Math.max(0.05, 1 - staggerAmt);
    const localT = seg.t;
    const active = Math.sin(Math.PI * localT);
    const styleActive = reduced ? active * 0.25 : active;

    const dynamicMix = waveMix * 0.95 + streamMix * 0.6;
    const noiseAmp =
      (reduced ? 0.35 : 1) *
      (isHold ? 0.028 + dynamicMix * 0.16 : 0.11 + dynamicMix * 0.13) *
      (0.7 + p * 0.5);

    // Spring strength: convergence is a little firmer; explosions release first.
    let kBase = light.spring;
    if (style === 'converge') kBase *= 1.08;
    else if (style === 'construct') kBase *= 0.94;
    else if (style === 'explode') kBase *= 0.58 + 0.42 * smoothstep(0.05, 0.55, localT);
    else if (style === 'flow') kBase *= 0.9;

    // On a fast scroll the whole field gets a slight extra pull.
    const boost = 1 + Math.min(0.55, Math.abs(velocity) * 0.22);
    const K = kBase * boost;
    const damp = Math.exp(-DAMPING * dt);

    // Pointer repulsion mapped onto the plane of the text.
    const cam = getCameraAt(p);
    const pointerOn = this.pointerActive && !reduced;
    const repelRadius = Math.min(2.1, Math.max(0.45, this.visW * 0.085));
    const repelR2 = repelRadius * repelRadius;
    const repelX = (this.pointerX * this.visW * 0.5) / cam.zoom;
    const repelY = (this.pointerY * this.visH * 0.5) / cam.zoom;
    const repelForce = 190;

    const flowGain = (isHold ? 0.55 : 2.2) * (1 + dynamicMix * 2.2) * (reduced ? 0.25 : 1);

    const { pos, vel, seedA, seedB } = this;
    const linePos = this.linePosAttr.array as Float32Array;
    const trail = this.trailAttr.array as Float32Array;

    for (let i = 0; i < this.count; i += 1) {
      const o = i * 3;
      const o2 = i * 6;
      const a = seedA[i];
      const b = seedB[i];
      const ax = A[o]; const ay = A[o + 1]; const az = A[o + 2];
      const bx = B[o]; const by = B[o + 1]; const bz = B[o + 2];

      let tx = ax;
      let ty = ay;
      let tz = az;

      if (!isHold) {
        let pt = (localT - a * staggerAmt) * invStagger;
        if (pt < 0) pt = 0;
        else if (pt > 1) pt = 1;
        let e = pt * pt * (3 - 2 * pt);
        if (style === 'construct') {
          // Snap-like easing gives a built, layered feel.
          e = Math.pow(e, 1.25);
        } else if (style === 'converge') {
          e = e * e * (3 - 2 * e);
        }
        tx = ax + (bx - ax) * e;
        ty = ay + (by - ay) * e;
        tz = az + (bz - az) * e;

        if (styleActive > 0.001) {
          if (style === 'vortex') {
            const ang = styleActive * (0.85 + a * 1.15) * (0.6 + 0.4 * b);
            const cs = Math.cos(ang);
            const sn = Math.sin(ang);
            const rx = tx * cs - ty * sn;
            const ry = tx * sn + ty * cs;
            const scale = 1 + styleActive * 0.2 * (b - 0.25);
            tx = rx * scale;
            ty = ry * scale;
            tz += styleActive * (a - 0.5) * 3.4;
          } else if (style === 'stream') {
            const phase = a * Math.PI * 2;
            tx += styleActive * Math.sin(phase + localT * 5.5) * (0.75 + b * 0.9);
            ty += styleActive * Math.cos(phase * 1.3 + localT * 4.2) * (0.55 + a * 0.65);
            tz += styleActive * (b - 0.5) * 3.2;
          } else if (style === 'flow') {
            const phase = a * Math.PI * 2;
            tx += styleActive * Math.sin(phase + localT * 4.8) * 0.85;
            ty += styleActive * Math.sin(b * Math.PI * 2 + localT * 3.4) * 0.68;
            tz += styleActive * (a - 0.5) * 2.6;
          } else if (style === 'explode') {
            tx += styleActive * (a - 0.32) * 2.6;
            ty += styleActive * (b - 0.5) * 2.2;
            tz += styleActive * (b - 0.35) * 4.5;
          } else if (style === 'converge') {
            const phase = a * Math.PI * 2;
            tx += styleActive * Math.sin(phase + localT * 3.2) * 0.55;
            ty += styleActive * Math.cos(b * Math.PI * 2 + localT * 2.4) * 0.5;
            tz += styleActive * Math.sin(phase * 0.7) * 0.9;
          } else if (style === 'construct') {
            tx += styleActive * (b - 0.5) * 0.35;
            ty += styleActive * 0.14 * Math.sin(a * 12.0 + localT * 6.0);
          }
        }
      }

      // Living wave and stream formations.
      if (waveMix > 0.001) {
        ty += Math.sin(tx * 0.72 + t * 1.45 + tz * 0.28) * 0.28 * waveMix;
        tz += Math.cos(tx * 0.54 + t * 1.05 + ty * 0.2) * 0.48 * waveMix;
        tx += Math.sin(tz * 0.4 + t * 0.8) * 0.12 * waveMix;
      }
      if (streamMix > 0.001) {
        ty += Math.sin(tx * 0.52 + t * 1.25 + a * 6.283) * 0.17 * streamMix;
        tz += Math.sin(tx * 0.36 + t * 0.85 + b * 5.1) * 0.3 * streamMix;
      }
      if (scatterMix > 0.001) {
        ty += Math.sin(a * 20.0 + t * 0.9) * 0.14 * scatterMix;
        tz += Math.cos(b * 17.0 + t * 0.7) * 0.25 * scatterMix;
      }

      // Noise-driven movement: a smooth 3D flow field keeps every formation alive.
      const nx = noise3(tx * 0.2 + t * 0.06, ty * 0.2, a * 2.4 + tz * 0.16);
      const ny = noise3(tx * 0.2 + 11.3, ty * 0.2 - t * 0.045, b * 2.4 + 4.7);
      tx += nx * noiseAmp;
      ty += ny * noiseAmp;
      tz += (nx - ny) * noiseAmp * 1.15;

      const x = pos[o];
      const y = pos[o + 1];
      const z = pos[o + 2];
      let vx = vel[o];
      let vy = vel[o + 1];
      let vz = vel[o + 2];

      // Spring attraction toward the blended target.
      vx += (tx - x) * K * dt + nx * flowGain * dt;
      vy += (ty - y) * K * dt + ny * flowGain * dt;
      vz += (tz - z) * K * 0.92 * dt + (nx - ny) * flowGain * 0.5 * dt;

      // Pointer repulsion: move the cursor through the field to part it.
      if (pointerOn) {
        const dx = x - repelX;
        const dy = y - repelY;
        const d2 = dx * dx + dy * dy;
        if (d2 < repelR2 && d2 > 1e-5) {
          const d = Math.sqrt(d2);
          const fall = 1 - d / repelRadius;
          const f = (repelForce * fall * fall * dt) / d;
          vx += dx * f;
          vy += dy * f;
          vz += (a - 0.5) * 2.2 * fall * dt;
        }
      }

      // Damping and integration.
      vx *= damp;
      vy *= damp;
      vz *= damp;
      const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
      const maxSpeed = 72;
      if (speed > maxSpeed) {
        const sc = maxSpeed / speed;
        vx *= sc; vy *= sc; vz *= sc;
      }
      const nxPos = x + vx * dt;
      const nyPos = y + vy * dt;
      const nzPos = z + vz * dt;
      pos[o] = nxPos;
      pos[o + 1] = nyPos;
      pos[o + 2] = nzPos;
      vel[o] = vx;
      vel[o + 1] = vy;
      vel[o + 2] = vz;

      // Trail segment trails behind the current velocity.
      const trailLen = 0.085;
      linePos[o2] = nxPos - vx * trailLen;
      linePos[o2 + 1] = nyPos - vy * trailLen;
      linePos[o2 + 2] = nzPos - vz * trailLen;
      linePos[o2 + 3] = nxPos;
      linePos[o2 + 4] = nyPos;
      linePos[o2 + 5] = nzPos;
      const ti = i * 2;
      trail[ti] = 0;
      trail[ti + 1] = Math.min(1, speed * 0.05);
    }
  }

  private renderFrame(p: number, dt: number, velocity: number): void {
    const light = getLighting(p, this.reduced);
    const cam = getCameraAt(p);
    const reduced = this.reduced;
    const t = reduced ? 0 : this.time;
    const motion = reduced ? 0.18 : 1;
    const pointerX = this.pointerActive && !reduced ? this.pointerX : 0;
    const pointerY = this.pointerActive && !reduced ? this.pointerY : 0;

    const camX =
      cam.nx * this.visW * 0.055 * motion +
      pointerX * this.visW * 0.012 +
      Math.sin(t * 0.13) * this.visW * 0.006 * motion;
    const camY =
      cam.ny * this.visH * 0.055 * motion +
      pointerY * this.visH * 0.012 +
      Math.cos(t * 0.17) * this.visH * 0.006 * motion;
    const camZ = BASE_Z / cam.zoom;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(pointerX * this.visW * 0.004, pointerY * this.visH * 0.004, 0);
    const roll = cam.roll * motion + Math.sin(t * 0.11) * 0.012 * motion;
    this.camera.rotateZ(roll);
    this.camera.updateMatrixWorld();

    this.stepPhysics(p, dt, velocity);

    this.uBrightness.value = light.brightness * this.pointBoost;
    this.uOpacity.value = light.opacity;
    this.uFlash.value = light.flash;
    this.uTrail.value = light.trail * (reduced ? 0.35 : 1);

    this.updateBuffers();
    this.renderer.render(this.scene, this.camera);

    // Reveal a little extra glow through CSS overlays.
    this.root.style.setProperty('--film-p', p.toFixed(4));
    this.root.style.setProperty('--reveal', smoothstep(0.9, 1.0, p).toFixed(4));
    this.root.style.setProperty('--flash', light.flash.toFixed(4));
    this.root.style.setProperty('--glow', light.glow.toFixed(4));
    const ui = 1 - smoothstep(0.925, 0.958, p);
    this.root.style.setProperty('--ui-opacity', ui.toFixed(3));
    this.root.style.setProperty('--cue-opacity', (ui * (1 - smoothstep(0.004, 0.028, p))).toFixed(3));

    const scene = getSceneIndex(p);
    if (scene !== this.sceneIndex) {
      this.sceneIndex = scene;
      this.root.dataset.scene = String(scene);
      this.callbacks.onScene?.(scene);
    }
    const shouldReveal = p > 0.955;
    if (shouldReveal !== this.revealed) {
      this.revealed = shouldReveal;
      if (shouldReveal) this.root.dataset.revealed = 'true';
      else delete this.root.dataset.revealed;
    }
  }

  private frame = (now: number): void => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    if (this.rafPaused) return;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.034, Math.max(0.001, Number.isFinite(rawDt) ? rawDt : 0.016));
    const frameMs = dt * 1000;
    this.time += dt;

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const rawP = clamp01(scrollY / this.scrollRange);
    this.pTarget = rawP;

    const prevP = this.p;
    const jump = Math.abs(rawP - prevP) > 0.18;
    let p: number;
    if (jump) {
      p = rawP;
    } else {
      const ease = 1 - Math.exp(-dt * 5.4);
      p = prevP + (rawP - prevP) * ease;
      if (Math.abs(rawP - p) < 0.00025) p = rawP;
    }
    this.p = p;
    const progressVelocity = (p - prevP) / Math.max(dt, 1e-4);

    // Impulses at the two explosion beats, only during normal scrolling.
    if (!jump && p > prevP) {
      if (prevP < 0.093 && p >= 0.093) this.burst(19, 0.15);
      if (prevP < 0.896 && p >= 0.896) this.burst(43, 1);
    }

    this.renderFrame(p, dt, progressVelocity);
    this.callbacks.onProgress?.(p, progressVelocity, dt);

    // Adaptive quality: if the device struggles, lower the internal resolution.
    this.frameMsAvg += (frameMs - this.frameMsAvg) * 0.05;
    this.qualityFrames += 1;
    if (this.qualityFrames > 75 && this.frameMsAvg > 27 && this.qualityDrops < 2) {
      this.qualityFrames = 0;
      this.qualityDrops += 1;
      this.quality = Math.max(0.6, this.quality - 0.2);
      this.renderer.setPixelRatio(this.basePR * this.quality);
      this.uPixelRatio.value = this.basePR * this.quality;
      this.renderer.setSize(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight), false);
    }
  };

  dispose(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.rebuildTimer);
    this.unbindEvents();
    if (this.geometry) this.geometry.dispose();
    if (this.trailGeometry) this.trailGeometry.dispose();
    this.materials.forEach((m) => m.dispose());
    if (this.renderer) this.renderer.dispose();
    delete this.root.dataset.filmReady;
  }
}
