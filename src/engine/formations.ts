import type { FormationId } from './timeline';
import { mulberry32 } from './noise';

export const BASE_Z = 13.5;
export const FOV = 50;

export function getViewExtents(aspect: number): { visW: number; visH: number } {
  const visH = 2 * BASE_Z * Math.tan((FOV * Math.PI) / 360);
  return { visW: visH * aspect, visH };
}

type EnvKind =
  | 'void'
  | 'dust'
  | 'rings'
  | 'lattice'
  | 'blocks'
  | 'ribbons'
  | 'arch'
  | 'interfaces'
  | 'streams'
  | 'wave'
  | 'scatter'
  | 'stars';

interface TextSpec {
  kind: 'text';
  wide: string[];
  narrow?: string[];
  env: EnvKind;
  envFrac: number;
  fitW: number;
  fitH: number;
}

interface EnvSpec {
  kind: 'env';
  env: EnvKind;
}

type FormationSpec = TextSpec | EnvSpec;

const FORMATION_SPECS: Record<FormationId, FormationSpec> = {
  void: { kind: 'env', env: 'void' },
  nothing: {
    kind: 'text',
    wide: ['NOT EVERYTHING', 'STARTS WITH', 'A PLAN.'],
    narrow: ['NOT', 'EVERYTHING', 'STARTS WITH', 'A PLAN.'],
    env: 'dust',
    envFrac: 0.08,
    fitW: 0.86,
    fitH: 0.68,
  },
  scatter: { kind: 'env', env: 'scatter' },
  idea: {
    kind: 'text',
    wide: ['SOMETIMES', 'IT STARTS', 'WITH AN IDEA.'],
    narrow: ['SOMETIMES', 'IT STARTS', 'WITH', 'AN IDEA.'],
    env: 'dust',
    envFrac: 0.1,
    fitW: 0.86,
    fitH: 0.68,
  },
  imagine: {
    kind: 'text',
    wide: ['IMAGINE.'],
    env: 'rings',
    envFrac: 0.18,
    fitW: 0.82,
    fitH: 0.6,
  },
  create: {
    kind: 'text',
    wide: ['CREATE.'],
    env: 'lattice',
    envFrac: 0.2,
    fitW: 0.82,
    fitH: 0.6,
  },
  build: {
    kind: 'text',
    wide: ['BUILD.'],
    env: 'blocks',
    envFrac: 0.22,
    fitW: 0.82,
    fitH: 0.6,
  },
  streams: { kind: 'env', env: 'streams' },
  max: {
    kind: 'text',
    wide: ['MAX', 'BEULLENS'],
    env: 'dust',
    envFrac: 0.05,
    fitW: 0.92,
    fitH: 0.72,
  },
  wave: { kind: 'env', env: 'wave' },
  identity: {
    kind: 'text',
    wide: ['DESIGNER.', 'DEVELOPER.', 'CREATOR.'],
    env: 'ribbons',
    envFrac: 0.14,
    fitW: 0.86,
    fitH: 0.74,
  },
  arch: { kind: 'env', env: 'arch' },
  phil1: {
    kind: 'text',
    wide: ['I DON’T JUST', 'BUILD WEBSITES.'],
    narrow: ['I DON’T', 'JUST BUILD', 'WEBSITES.'],
    env: 'arch',
    envFrac: 0.3,
    fitW: 0.82,
    fitH: 0.6,
  },
  phil2: {
    kind: 'text',
    wide: ['I BUILD', 'EXPERIENCES.'],
    env: 'arch',
    envFrac: 0.34,
    fitW: 0.84,
    fitH: 0.62,
  },
  interfaces: { kind: 'env', env: 'interfaces' },
  detail: {
    kind: 'text',
    wide: ['EVERY DETAIL', 'MATTERS.'],
    narrow: ['EVERY', 'DETAIL', 'MATTERS.'],
    env: 'interfaces',
    envFrac: 0.28,
    fitW: 0.82,
    fitH: 0.6,
  },
  intent: {
    kind: 'text',
    wide: ['EVERY EXPERIENCE', 'IS INTENTIONAL.'],
    narrow: ['EVERY', 'EXPERIENCE', 'IS', 'INTENTIONAL.'],
    env: 'interfaces',
    envFrac: 0.32,
    fitW: 0.84,
    fitH: 0.62,
  },
  lets: {
    kind: 'text',
    wide: ['LET’S BUILD', 'SOMETHING.'],
    env: 'dust',
    envFrac: 0.04,
    fitW: 0.62,
    fitH: 0.52,
  },
  aftermath: { kind: 'env', env: 'stars' },
};

export const FORMATION_IDS = Object.keys(FORMATION_SPECS) as FormationId[];

interface BuildContext {
  visW: number;
  visH: number;
  aspect: number;
  narrow: boolean;
  reduced: boolean;
}

interface EnvContext extends BuildContext {
  count: number;
  rng: () => number;
  exW: number;
  exH: number;
}

type Sample = [number, number, number];

function insideExclusion(x: number, y: number, ctx: EnvContext): boolean {
  return ctx.exH > 0 && Math.abs(x) <= ctx.exW && Math.abs(y) <= ctx.exH;
}

function fillEnv(
  ctx: EnvContext,
  out: Float32Array,
  sampler: (rng: () => number) => Sample,
  outOffset = 0,
): Float32Array {
  let i = 0;
  let tries = 0;
  const limit = ctx.count * 28 + 200;
  while (i < ctx.count) {
    const p = sampler(ctx.rng);
    let x = p[0];
    let y = p[1];
    let z = p[2];
    tries += 1;
    if (insideExclusion(x, y, ctx)) {
      if (tries < limit) continue;
      // Fallback: push the point into the safe bands above or below the text.
      const dir = y >= 0 ? 1 : -1;
      y = dir * (ctx.exH + ctx.rng() * ctx.visH * 0.16);
      z = (ctx.rng() - 0.5) * 5;
    }
    const o = outOffset + i * 3;
    out[o] = x;
    out[o + 1] = y;
    out[o + 2] = z;
    i += 1;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 3D helpers for architectural point clouds                           */
/* ------------------------------------------------------------------ */

interface Seg {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  w: number;
}

class SegmentBag {
  segs: Seg[] = [];
  total = 0;

  line(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    weight = 1,
  ): void {
    const len = Math.hypot(bx - ax, by - ay, bz - az) * weight;
    if (len < 1e-6) return;
    this.segs.push({ ax, ay, az, bx, by, bz, w: len });
    this.total += len;
  }

  sample(rng: () => number, jitter = 0.025): Sample {
    let r = rng() * this.total;
    let chosen = this.segs[this.segs.length - 1];
    for (let i = 0; i < this.segs.length; i += 1) {
      r -= this.segs[i].w;
      if (r <= 0) {
        chosen = this.segs[i];
        break;
      }
    }
    const t = rng();
    return [
      chosen.ax + (chosen.bx - chosen.ax) * t + (rng() - 0.5) * jitter * 2,
      chosen.ay + (chosen.by - chosen.ay) * t + (rng() - 0.5) * jitter * 2,
      chosen.az + (chosen.bz - chosen.az) * t + (rng() - 0.5) * jitter * 3,
    ];
  }
}

function transform3(
  x: number, y: number, z: number,
  cx: number, cy: number, cz: number,
  yaw: number, pitch: number, roll: number,
): Sample {
  // Roll (Z), then yaw (Y), then pitch (X).
  const cr = Math.cos(roll); const sr = Math.sin(roll);
  let x1 = x * cr - y * sr;
  let y1 = x * sr + y * cr;
  let z1 = z;
  const cyw = Math.cos(yaw); const syw = Math.sin(yaw);
  const x2 = x1 * cyw + z1 * syw;
  const z2 = -x1 * syw + z1 * cyw;
  const cp = Math.cos(pitch); const sp = Math.sin(pitch);
  const y3 = y1 * cp - z2 * sp;
  const z3 = y1 * sp + z2 * cp;
  return [x2 + cx, y3 + cy, z3 + cz];
}

function addBox(
  bag: SegmentBag,
  cx: number, cy: number, cz: number,
  sx: number, sy: number, sz: number,
  yaw: number, pitch: number, roll: number,
  weight = 1,
): void {
  const hx = sx / 2; const hy = sy / 2; const hz = sz / 2;
  const pts: Sample[] = [];
  for (let i = 0; i < 8; i += 1) {
    const x = (i & 1 ? 1 : -1) * hx;
    const y = (i & 2 ? 1 : -1) * hy;
    const z = (i & 4 ? 1 : -1) * hz;
    pts.push(transform3(x, y, z, cx, cy, cz, yaw, pitch, roll));
  }
  const edges: [number, number][] = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  for (const [a, b] of edges) {
    bag.line(pts[a][0], pts[a][1], pts[a][2], pts[b][0], pts[b][1], pts[b][2], weight);
  }
}

function addRing(
  bag: SegmentBag,
  cx: number, cy: number, cz: number,
  rx: number, ry: number,
  segments: number,
  startAngle: number,
  endAngle: number,
  weight = 1,
  plane: 'xy' | 'xz' = 'xy',
): void {
  let prev: Sample | null = null;
  for (let i = 0; i <= segments; i += 1) {
    const a = startAngle + ((endAngle - startAngle) * i) / segments;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * ry;
    const p: Sample = plane === 'xy'
      ? [cx + px, cy + py, cz]
      : [cx + px, cy + (Math.sin(a * 1.3) * 0.2 * ry), cz + Math.cos(a) * ry];
    if (prev) bag.line(prev[0], prev[1], prev[2], p[0], p[1], p[2], weight);
    prev = p;
  }
}

/* ------------------------------------------------------------------ */
/* Interface panels                                                    */
/* ------------------------------------------------------------------ */

interface Panel {
  cx: number; cy: number; cz: number;
  w: number; h: number;
  yaw: number; pitch: number; roll: number;
  kind: 'hero' | 'side' | 'card' | 'bar';
}

function panelTransform(panel: Panel, x: number, y: number, z = 0): Sample {
  return transform3(x, y, z, panel.cx, panel.cy, panel.cz, panel.yaw, panel.pitch, panel.roll);
}

function addPanel(
  bag: SegmentBag,
  dots: Sample[],
  p: Panel,
  detail: number,
): void {
  const hw = p.w / 2;
  const hh = p.h / 2;
  const line = (x1: number, y1: number, x2: number, y2: number, weight = 1, z = 0) => {
    const a = panelTransform(p, x1, y1, z);
    const b = panelTransform(p, x2, y2, z);
    bag.line(a[0], a[1], a[2], b[0], b[1], b[2], weight);
  };
  const rect = (x: number, y: number, w: number, h: number, weight = 1) => {
    line(x, y, x + w, y, weight);
    line(x + w, y, x + w, y + h, weight);
    line(x + w, y + h, x, y + h, weight);
    line(x, y + h, x, y, weight);
  };
  const blockFill = (x: number, y: number, w: number, h: number, count: number) => {
    const cols = Math.max(5, Math.round(Math.sqrt(count * (w / Math.max(h, 1e-3)))));
    const rows = Math.max(3, Math.ceil(count / cols));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const lx = x + ((c + 0.5) / cols) * w;
        const ly = y + ((r + 0.5) / rows) * h;
        dots.push(panelTransform(p, lx, ly, (Math.sin(c * 1.7 + r) * 0.5) * p.w * 0.02));
      }
    }
  };

  // Window outline.
  rect(-hw, -hh, p.w, p.h, 1.35);

  if (p.kind === 'bar') {
    line(-hw, hh - p.h * 0.3, hw, hh - p.h * 0.3, 0.8);
    if (detail > 0) {
      rect(-hw * 0.82, -hh * 0.35, p.w * 0.38, p.h * 0.36, 0.9);
      rect(-hw * 0.3, -hh * 0.35, p.w * 0.5, p.h * 0.12, 0.8);
      line(-hw * 0.3, hh * 0.12, hw * 0.2, hh * 0.12, 0.7);
      line(-hw * 0.3, hh * 0.3, hw * 0.02, hh * 0.3, 0.7);
    }
    return;
  }

  // Title bar and window dots.
  const titleY = hh - p.h * 0.105;
  line(-hw, titleY, hw, titleY, 1.1);
  for (let d = 0; d < 3; d += 1) {
    const dx = -hw + p.w * (0.045 + d * 0.035);
    const dy = titleY + p.h * 0.05;
    line(dx - p.w * 0.006, dy, dx + p.w * 0.006, dy, 1.2);
  }
  // Tiny navigation dashes.
  for (let d = 0; d < 3; d += 1) {
    const dx = hw * 0.26 + d * p.w * 0.1;
    line(dx, titleY + p.h * 0.05, dx + p.w * 0.065, titleY + p.h * 0.05, 0.8);
  }

  const top = hh - p.h * 0.2;
  const bottom = -hh + p.h * 0.08;

  if (p.kind === 'hero') {
    // Hero block.
    const heroX = -hw + p.w * 0.08;
    const heroW = p.w * 0.84;
    const heroTop = top - p.h * 0.02;
    const heroH = p.h * 0.43;
    rect(heroX, heroTop - heroH, heroW, heroH, 1.0);
    blockFill(heroX + p.w * 0.025, heroTop - heroH + p.h * 0.03, heroW - p.w * 0.05, heroH - p.h * 0.06, Math.round(95 * detail));
    // Headline rails.
    line(heroX + p.w * 0.06, heroTop - p.h * 0.09, heroX + p.w * (0.4 + 0.12 * detail), heroTop - p.h * 0.09, 2.2);
    line(heroX + p.w * 0.06, heroTop - p.h * 0.155, heroX + p.w * 0.52, heroTop - p.h * 0.155, 2.2);
    line(heroX + p.w * 0.06, heroTop - p.h * 0.22, heroX + p.w * 0.32, heroTop - p.h * 0.22, 0.85);
    line(heroX + p.w * 0.06, heroTop - p.h * 0.27, heroX + p.w * 0.26, heroTop - p.h * 0.27, 0.85);
    // Button.
    rect(heroX + p.w * 0.06, heroTop - p.h * 0.385, p.w * 0.17, p.h * 0.07, 1.25);
    // Three cards below the hero.
    const cardY = heroTop - heroH - p.h * 0.16;
    const cardH = p.h * 0.135;
    for (let c = 0; c < 3; c += 1) {
      const cw = p.w * 0.26;
      const cx = -hw + p.w * 0.08 + c * p.w * 0.29;
      rect(cx, cardY, cw, cardH, 0.9);
      blockFill(cx + cw * 0.08, cardY + cardH * 0.2, cw * 0.84, cardH * 0.6, Math.round(9 * detail));
    }
    // Baseline chart rail.
    line(heroX, bottom, heroX + heroW * 0.72, bottom, 0.9);
  } else if (p.kind === 'side') {
    const innerX = -hw + p.w * 0.08;
    const innerW = p.w * 0.84;
    const imgH = p.h * 0.34;
    rect(innerX, top - imgH, innerW, imgH, 1.0);
    blockFill(innerX + innerW * 0.03, top - imgH + p.h * 0.03, innerW * 0.94, imgH - p.h * 0.06, Math.round(54 * detail));
    line(innerX, top - imgH - p.h * 0.085, innerX + innerW * 0.7, top - imgH - p.h * 0.085, 2.0);
    line(innerX, top - imgH - p.h * 0.16, innerX + innerW * 0.86, top - imgH - p.h * 0.16, 1.1);
    line(innerX, top - imgH - p.h * 0.22, innerX + innerW * 0.6, top - imgH - p.h * 0.22, 0.85);
    for (let r = 0; r < 3; r += 1) {
      const ry = top - imgH - p.h * (0.34 + r * 0.11);
      line(innerX, ry, innerX + innerW, ry, 0.65);
      line(innerX + innerW * 0.72, ry + p.h * 0.035, innerX + innerW * 0.92, ry + p.h * 0.035, 0.9);
    }
  } else {
    // Small card / widget.
    const innerX = -hw + p.w * 0.09;
    const innerW = p.w * 0.82;
    const innerH = p.h * 0.34;
    rect(innerX, top - innerH, innerW, innerH, 0.95);
    blockFill(innerX + innerW * 0.05, top - innerH + p.h * 0.04, innerW * 0.9, innerH - p.h * 0.08, Math.round(24 * detail));
    line(innerX, top - innerH - p.h * 0.1, innerX + innerW * 0.72, top - innerH - p.h * 0.1, 1.6);
    line(innerX, top - innerH - p.h * 0.2, innerX + innerW * 0.44, top - innerH - p.h * 0.2, 0.8);
    line(innerX, bottom + p.h * 0.02, innerX + innerW * 0.58, bottom + p.h * 0.02, 0.8);
  }
}

function buildPanelEnv(ctx: EnvContext, frameMode: boolean): Float32Array {
  const bag = new SegmentBag();
  const dots: Sample[] = [];
  const { visW, visH } = ctx;

  if (!frameMode) {
    addPanel(bag, dots, {
      cx: visW * 0.02, cy: visH * 0.01, cz: -0.2,
      w: visW * 0.54, h: visH * 0.66,
      yaw: -0.42, pitch: 0.07, roll: -0.025,
      kind: 'hero',
    }, 1.2);
    addPanel(bag, dots, {
      cx: -visW * 0.27, cy: -visH * 0.13, cz: -2.4,
      w: visW * 0.32, h: visH * 0.43,
      yaw: 0.5, pitch: -0.05, roll: 0.045,
      kind: 'side',
    }, 1);
    addPanel(bag, dots, {
      cx: visW * 0.31, cy: visH * 0.2, cz: 1.5,
      w: visW * 0.23, h: visH * 0.21,
      yaw: -0.55, pitch: 0.08, roll: 0.02,
      kind: 'card',
    }, 1);
    addPanel(bag, dots, {
      cx: visW * 0.22, cy: -visH * 0.35, cz: 1.2,
      w: visW * 0.24, h: visH * 0.12,
      yaw: -0.3, pitch: 0, roll: -0.02,
      kind: 'bar',
    }, 1);
  } else {
    addPanel(bag, dots, {
      cx: -visW * 0.38, cy: visH * 0.38, cz: -1.3,
      w: visW * 0.21, h: visH * 0.22,
      yaw: 0.4, pitch: 0.04, roll: 0.04,
      kind: 'card',
    }, 0.8);
    addPanel(bag, dots, {
      cx: visW * 0.39, cy: -visH * 0.37, cz: 0.7,
      w: visW * 0.22, h: visH * 0.23,
      yaw: -0.45, pitch: -0.03, roll: -0.03,
      kind: 'side',
    }, 0.85);
    addPanel(bag, dots, {
      cx: visW * 0.37, cy: visH * 0.39, cz: -1.7,
      w: visW * 0.19, h: visH * 0.17,
      yaw: -0.32, pitch: 0.04, roll: 0.05,
      kind: 'bar',
    }, 0.7);
    addPanel(bag, dots, {
      cx: -visW * 0.4, cy: -visH * 0.39, cz: 0.3,
      w: visW * 0.2, h: visH * 0.16,
      yaw: 0.36, pitch: -0.03, roll: -0.04,
      kind: 'bar',
    }, 0.7);
    // Thin interface frame spanning behind the typography.
    const fz = -3.2;
    bag.line(-visW * 0.52, visH * 0.49, fz, visW * 0.52, visH * 0.49, fz, 1.2);
    bag.line(-visW * 0.52, -visH * 0.49, fz, visW * 0.52, -visH * 0.49, fz, 1.2);
  }

  const useDots = dots.length > 0;
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => {
    if (useDots && rng() < 0.24) {
      const d = dots[Math.floor(rng() * dots.length)];
      return [d[0] + (rng() - 0.5) * 0.06, d[1] + (rng() - 0.5) * 0.06, d[2] + (rng() - 0.5) * 0.12];
    }
    return bag.sample(rng, 0.022);
  });
}

/* ------------------------------------------------------------------ */
/* Architectural environments                                          */
/* ------------------------------------------------------------------ */

function buildArchEnv(ctx: EnvContext, frameMode: boolean): Float32Array {
  const bag = new SegmentBag();
  const { visW, visH } = ctx;

  if (!frameMode) {
    const s = Math.min(visW * 0.34, visH * 0.68);
    addBox(bag, 0, 0.02 * visH, -0.4, s, s, s, 0.65, 0.35, 0.1, 1.2);
    addBox(bag, 0, 0.02 * visH, -0.4, s * 0.56, s * 0.56, s * 0.56, -0.45, 0.2, -0.28, 1.1);
    addBox(bag, -visW * 0.34, -visH * 0.2, -2.4, s * 0.4, s * 0.4, s * 0.4, 0.9, 0.5, 0.22, 0.9);
    addBox(bag, visW * 0.35, visH * 0.18, -2.0, s * 0.34, s * 0.34, s * 0.34, -0.6, 0.4, -0.16, 0.9);
    addBox(bag, -visW * 0.38, visH * 0.28, 1.0, s * 0.22, s * 0.22, s * 0.22, 0.35, 0.25, 0.2, 0.8);
    addBox(bag, visW * 0.4, -visH * 0.3, 0.6, s * 0.24, s * 0.24, s * 0.24, -0.3, 0.4, -0.1, 0.8);

    // Perspective floor grid.
    const yF = -visH * 0.36;
    for (let k = -4; k <= 2; k += 1) {
      bag.line(-visW * 0.56, yF, k * 1.05, visW * 0.56, yF, k * 1.05, 0.9);
    }
    for (let ix = -6; ix <= 6; ix += 1) {
      bag.line(ix * visW * 0.085, yF, -4.2, ix * visW * 0.085, yF, 2.1, 0.85);
    }

    // Pillars.
    for (const side of [-1, 1]) {
      addBox(bag, side * visW * 0.41, -visH * 0.07, -1.3, visW * 0.05, visH * 0.64, 0.85, 0.22 * side, 0, 0, 1.05);
      for (let r = 0; r < 5; r += 1) {
        const yy = -visH * 0.3 + r * visH * 0.13;
        bag.line(side * visW * 0.41 - visW * 0.04, yy, 0.2, side * visW * 0.41 + visW * 0.04, yy, 0.2, 0.7);
      }
    }

    // Ceiling frame and portal rings.
    bag.line(-visW * 0.5, visH * 0.43, -1.7, visW * 0.5, visH * 0.43, -1.7, 1.3);
    bag.line(-visW * 0.5, visH * 0.38, -1.7, visW * 0.5, visH * 0.38, -1.7, 0.8);
    bag.line(-visW * 0.5, visH * 0.43, -1.7, -visW * 0.5, -visH * 0.36, -1.7, 0.9);
    bag.line(visW * 0.5, visH * 0.43, -1.7, visW * 0.5, -visH * 0.36, -1.7, 0.9);

    const ax = Math.min(visW * 0.42, visH * 0.86);
    const ay = Math.min(visH * 0.45, visW * 0.72);
    addRing(bag, 0, -visH * 0.08, -1.9, ax, ay, 56, Math.PI * 0.06, Math.PI * 0.94, 1.15);
    addRing(bag, 0, -visH * 0.08, -2.2, ax * 0.84, ay * 0.84, 48, Math.PI * 0.08, Math.PI * 0.92, 1.0);
    addRing(bag, 0, 0, -0.4, s * 0.68, s * 0.68, 32, 0, Math.PI * 2, 0.65, 'xz');
  } else {
    // A frame of digital architecture that surrounds the words.
    const fz = -2.0;
    const ox = visW * 0.5;
    const oy = visH * 0.45;
    bag.line(-ox, oy, fz, ox, oy, fz, 1.4);
    bag.line(-ox, -oy, fz, ox, -oy, fz, 1.4);
    bag.line(-ox, -oy, fz, -ox, oy, fz, 1.0);
    bag.line(ox, -oy, fz, ox, oy, fz, 1.0);
    bag.line(-ox, oy * 0.84, fz - 0.5, ox * 0.55, oy * 0.84, fz - 0.5, 0.9);
    bag.line(-ox * 0.55, -oy * 0.84, fz - 0.5, ox, -oy * 0.84, fz - 0.5, 0.9);

    // Corner frames.
    addBox(bag, -visW * 0.43, visH * 0.37, -1.0, visW * 0.055, visH * 0.1, 0.7, 0.45, 0.25, 0.15, 1.0);
    addBox(bag, visW * 0.43, -visH * 0.37, 0.7, visW * 0.055, visH * 0.1, 0.7, -0.4, 0.3, -0.12, 1.0);
    addBox(bag, visW * 0.42, visH * 0.38, -1.5, visW * 0.045, visH * 0.08, 0.6, -0.35, 0.2, 0.1, 0.85);
    addBox(bag, -visW * 0.42, -visH * 0.38, 0.4, visW * 0.045, visH * 0.08, 0.6, 0.3, 0.25, -0.1, 0.85);

    // Floor grid underneath the wording.
    const yF = -visH * 0.5;
    for (let k = -3; k <= 1; k += 1) {
      bag.line(-visW * 0.58, yF + (k + 3) * visH * 0.025, k * 1.1, visW * 0.58, yF + (k + 3) * visH * 0.025, k * 1.1, 0.95);
    }
    for (let ix = -7; ix <= 7; ix += 1) {
      bag.line(ix * visW * 0.076, yF, -3.1, ix * visW * 0.076, yF + visH * 0.075, 1.1, 0.8);
    }

    // Side rails and top beams.
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k += 1) {
        const yy = -visH * 0.24 + k * visH * 0.12;
        const zz = -1.4 + (k % 2) * 0.8;
        bag.line(side * visW * 0.49, yy, zz, side * visW * 0.49, yy + visH * 0.025, zz, 1.2);
      }
    }
    for (let tx = -4; tx <= 4; tx += 1) {
      const xx = tx * visW * 0.105;
      bag.line(xx, visH * 0.47, -1.5, xx, visH * 0.42, -1.5, 0.9);
    }
  }

  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => bag.sample(rng, 0.032));
}

/* ------------------------------------------------------------------ */
/* Other environments                                                  */
/* ------------------------------------------------------------------ */

function buildDustEnv(ctx: EnvContext): Float32Array {
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => {
    const side = rng();
    let x: number;
    let y: number;
    if (side < 0.68) {
      x = (rng() < 0.5 ? -1 : 1) * (ctx.exW + rng() * ctx.visW * 0.2);
      y = (rng() * 2 - 1) * ctx.visH * 0.58;
    } else {
      x = (rng() * 2 - 1) * ctx.visW * 0.62;
      y = (rng() < 0.5 ? -1 : 1) * (ctx.exH + rng() * ctx.visH * 0.2);
    }
    return [x, y, -12 + Math.pow(rng(), 0.7) * 9.5];
  });
}

function buildRingsEnv(ctx: EnvContext): Float32Array {
  const R = Math.min(ctx.visW * 0.63, ctx.visH * 1.15);
  const rings = [
    { r: 0.76, z: -1.6, ph: 0.2 },
    { r: 0.92, z: -2.2, ph: 1.4 },
    { r: 1.06, z: -0.8, ph: 2.6 },
  ];
  const spokes = 18;
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => {
    if (rng() < 0.28) {
      const a = Math.floor(rng() * spokes) / spokes * Math.PI * 2 + 0.08;
      const rad = R * (0.56 + rng() * 0.52);
      return [
        Math.cos(a) * rad + (rng() - 0.5) * 0.2,
        Math.sin(a) * rad * 0.58 + (rng() - 0.5) * 0.2,
        -2.6 + rng() * 3.0,
      ];
    }
    const ring = rings[Math.floor(rng() * rings.length)];
    const a = rng() * Math.PI * 2;
    const rad = R * ring.r * (1 + (rng() - 0.5) * 0.035);
    return [
      Math.cos(a) * rad,
      Math.sin(a) * rad * 0.58,
      ring.z + Math.sin(a * 2 + ring.ph) * 1.4 + (rng() - 0.5) * 0.45,
    ];
  });
}

function buildLatticeEnv(ctx: EnvContext): Float32Array {
  const bag = new SegmentBag();
  const { visW, visH } = ctx;
  const xs = [0.48, 0.56, 0.65];
  for (const side of [-1, 1]) {
    for (const fx of xs) {
      bag.line(side * visW * fx, -visH * 0.56, -1.2, side * visW * fx, visH * 0.56, -1.2, 1.3);
      bag.line(side * visW * fx, -visH * 0.56, -1.2, side * visW * (fx + 0.05), visH * 0.56, 1.2, 0.55);
    }
  }
  for (const side of [-1, 1]) {
    for (const fy of [0.36, 0.44, 0.53]) {
      bag.line(-visW * 0.62, side * visH * fy, -1.6, visW * 0.62, side * visH * fy, -1.6, 1.15);
      bag.line(-visW * 0.62, side * visH * fy, -1.6, visW * 0.62, side * visH * (fy - 0.015), 0.8, 0.55);
    }
  }
  // Data columns in the corners.
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const cx = sx * visW * 0.44;
      const cy = sy * visH * 0.42;
      for (let k = 0; k < 4; k += 1) {
        const w = 0.022 * visW;
        const h = 0.04 * visH;
        bag.line(cx - w + k * w * 1.2, cy - h, 1.2, cx - w + k * w * 1.2, cy + h, 1.2, 0.9);
      }
      bag.line(cx - visW * 0.055, cy - visH * 0.055, 1.2, cx + visW * 0.055, cy - visH * 0.055, 1.2, 0.8);
    }
  }
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => bag.sample(rng, 0.035));
}

function buildBlocksEnv(ctx: EnvContext): Float32Array {
  const bag = new SegmentBag();
  const { visW, visH } = ctx;
  const boxes: Array<[number, number, number, number, number, number, number, number, number, number]> = [
    [-0.45, 0.37, -1.2, 0.1, 0.2, 0.12, 0.4, 0.3, 0.1, 0.14],
    [0.45, 0.36, 0.7, 0.11, 0.22, 0.12, -0.35, 0.25, -0.1, 0.14],
    [-0.44, -0.37, 0.5, 0.12, 0.2, 0.13, 0.3, 0.4, 0.15, 0.15],
    [0.44, -0.38, -0.8, 0.12, 0.22, 0.14, -0.45, 0.3, -0.2, 0.15],
    [-0.29, 0.42, -2.0, 0.08, 0.14, 0.09, 0.55, 0.2, 0.1, 0.1],
    [0.31, 0.43, -2.2, 0.085, 0.15, 0.09, -0.4, 0.3, -0.15, 0.1],
    [-0.26, -0.43, -1.5, 0.09, 0.15, 0.1, 0.25, 0.35, 0.1, 0.1],
    [0.27, -0.43, 0.9, 0.085, 0.12, 0.1, -0.3, 0.4, -0.12, 0.1],
  ];
  for (const [fx, fy, z, w, h, d, yaw, pitch, roll, weight] of boxes) {
    addBox(bag, fx * visW, fy * visH, z, w * visW, h * visH, d * visW, yaw, pitch, roll, weight * 2.2);
  }
  // Scaffolding / blueprint base along the bottom.
  const baseY = -visH * 0.5;
  for (let k = 0; k < 4; k += 1) {
    bag.line(-visW * 0.58, baseY + k * visH * 0.022, -2.2 + k * 0.9, visW * 0.58, baseY + k * visH * 0.022, -2.2 + k * 0.9, 1.0);
  }
  for (let ix = -7; ix <= 7; ix += 1) {
    bag.line(ix * visW * 0.078, baseY, -2.6, ix * visW * 0.078, baseY + visH * 0.07, 1.0, 0.8);
  }
  // Upper rails.
  for (const side of [-1, 1]) {
    bag.line(-visW * 0.6, side * visH * 0.51, -1.0, visW * 0.6, side * visH * 0.51, -1.0, 1.1);
    bag.line(-visW * 0.6, side * visH * 0.56, -1.0, visW * 0.6, side * visH * 0.56, -1.0, 0.7);
  }
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => bag.sample(rng, 0.042));
}

function buildRibbonsEnv(ctx: EnvContext): Float32Array {
  const { visW, visH } = ctx;
  const ribbons = [
    { side: 1, base: 0.37, amp: 0.075, freq: 2.3, z: -2.2, ph: 0.3 },
    { side: 1, base: 0.46, amp: 0.055, freq: 3.1, z: -0.8, ph: 1.8 },
    { side: -1, base: 0.36, amp: 0.08, freq: 2.0, z: -1.8, ph: 2.2 },
    { side: -1, base: 0.46, amp: 0.06, freq: 3.3, z: -0.4, ph: 0.9 },
  ];
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => {
    if (rng() < 0.2) {
      const side = rng() < 0.5 ? 1 : -1;
      return [
        (rng() * 2 - 1) * visW * 0.58,
        side * (ctx.exH + rng() * visH * 0.2),
        -5 + rng() * 6,
      ];
    }
    const rb = ribbons[Math.floor(rng() * ribbons.length)];
    const u = rng();
    const xn = (u - 0.5) * 2;
    const x = xn * visW * 0.62;
    const wave = Math.sin(xn * Math.PI * rb.freq + rb.ph) * rb.amp * visH;
    const fine = Math.sin(xn * Math.PI * rb.freq * 2.35 + rb.ph * 1.7) * rb.amp * 0.32 * visH;
    const thick = (rng() - 0.5) * visH * 0.032;
    return [
      x,
      rb.side * rb.base * visH + wave + fine + thick,
      rb.z + Math.cos(xn * Math.PI * rb.freq * 0.8 + rb.ph) * 1.9 + (rng() - 0.5) * 0.55,
    ];
  });
}

function buildStreamsEnv(ctx: EnvContext): Float32Array {
  const { visW, visH } = ctx;
  const streams = Array.from({ length: 11 }, (_, i) => ({
    y0: -0.43 + (i / 10) * 0.86,
    amp: 0.052 + (i % 3) * 0.022,
    freq: 2.2 + (i % 4) * 0.55,
    z0: -2.8 + (i % 5) * 0.95,
    ph: i * 1.37,
  }));
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => {
    if (rng() < 0.06) {
      return [
        (rng() * 2 - 1) * visW * 0.66,
        (rng() * 2 - 1) * visH * 0.56,
        -4 + rng() * 7,
      ];
    }
    const st = streams[Math.floor(rng() * streams.length)];
    const xn = (rng() - 0.5) * 2;
    const x = xn * visW * 0.66;
    const wave = Math.sin(xn * Math.PI * st.freq + st.ph) * st.amp * visH;
    const wave2 = Math.sin(xn * Math.PI * st.freq * 2.1 + st.ph * 1.8) * st.amp * 0.36 * visH;
    return [
      x + (rng() - 0.5) * 0.3,
      st.y0 * visH + wave + wave2 + (rng() - 0.5) * visH * 0.05,
      st.z0 + Math.cos(xn * Math.PI * st.freq * 0.75 + st.ph) * 1.55 + (rng() - 0.5) * 0.8,
    ];
  });
}

function buildWaveEnv(ctx: EnvContext): Float32Array {
  const { visW, visH } = ctx;
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => {
    if (rng() < 0.13) {
      // Spray thrown ahead of the crest.
      const u = rng();
      const x = (u - 0.5) * visW * 1.55;
      const crest = Math.sin(u * Math.PI * 2.2) * visH * 0.26 + Math.sin(u * Math.PI * 1.1 + 1.3) * visH * 0.1;
      return [
        x + (rng() - 0.5) * visW * 0.16,
        crest + (rng() - 0.15) * visH * 0.42,
        -2.5 + rng() * 5.6,
      ];
    }
    const layer = Math.floor(rng() * 9);
    const ln = (layer - 4) / 4;
    const u = rng();
    const v = rng();
    const x = (u - 0.5) * visW * 1.52 + (v - 0.5) * visW * 0.1;
    const phase = u * Math.PI * 2.3 + layer * 0.17;
    const base = ln * visH * 0.26;
    const crest = Math.sin(phase) * visH * 0.2 + Math.sin(phase * 0.5 + 1.2) * visH * 0.085;
    const sheet = (v - 0.5) * visH * 0.2 * (0.45 + 0.55 * Math.sin(phase + 1.1) ** 2);
    return [
      x,
      base + crest + sheet,
      ln * 2.4 + Math.cos(phase) * 2.5 + Math.sin(v * Math.PI) * 1.5,
    ];
  });
}

function buildScatterEnv(ctx: EnvContext): Float32Array {
  const { visW, visH } = ctx;
  const R = Math.min(visW * 0.52, visH * 0.98);
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    const ring = rng() < 0.64;
    const rn = ring ? 0.56 + rng() * 0.32 : 0.12 + Math.pow(rng(), 0.58) * 0.82;
    const rad = R * rn;
    return [
      Math.sin(phi) * Math.cos(theta) * rad * 1.32,
      Math.cos(phi) * rad * 0.8,
      Math.sin(phi) * Math.sin(theta) * rad * 0.9 - 1.0,
    ];
  });
}

function buildStarsEnv(ctx: EnvContext): Float32Array {
  const { visW, visH } = ctx;
  return fillEnv(ctx, new Float32Array(ctx.count * 3), (rng) => {
    if (rng() < 0.72) {
      return [
        (rng() * 2 - 1) * visW * 0.88,
        (rng() * 2 - 1) * visH * 0.8,
        -20 + Math.pow(rng(), 0.82) * 25,
      ];
    }
    // A soft diagonal dust lane behind the portfolio hero.
    const u = rng();
    const lane = Math.sin(u * 5.2 + 0.6) * visH * 0.11;
    return [
      (u - 0.5) * visW * 1.78 + (rng() - 0.5) * visW * 0.14,
      (u - 0.5) * visH * 0.72 + lane + (rng() - 0.5) * visH * 0.15,
      -9 + rng() * 13.5,
    ];
  });
}

function buildVoidFormation(ctx: EnvContext): Float32Array {
  const out = new Float32Array(ctx.count * 3);
  const cluster = Math.max(70, Math.floor(ctx.count * 0.035));
  for (let i = 0; i < ctx.count; i += 1) {
    const o = i * 3;
    if (i < cluster) {
      // A loose gathering of points in the distance, slightly right of centre.
      const a = ctx.rng() * Math.PI * 2;
      const rad = Math.pow(ctx.rng(), 0.65);
      out[o] = Math.cos(a) * rad * ctx.visW * 0.085 + ctx.visW * 0.03;
      out[o + 1] = Math.sin(a) * rad * ctx.visH * 0.055 + ctx.visH * 0.02;
      out[o + 2] = -26 + ctx.rng() * 7;
    } else {
      // Far outside the depth of field: invisible until the camera pushes in.
      out[o] = (ctx.rng() * 2 - 1) * ctx.visW * 0.9;
      out[o + 1] = (ctx.rng() * 2 - 1) * ctx.visH * 0.8;
      out[o + 2] = -98 + ctx.rng() * 26;
    }
  }
  return out;
}

function buildEnv(kind: EnvKind, ctx: EnvContext): Float32Array {
  const frameMode = ctx.exH > 0;
  switch (kind) {
    case 'void':
      return buildVoidFormation(ctx);
    case 'dust':
      return buildDustEnv(ctx);
    case 'rings':
      return buildRingsEnv(ctx);
    case 'lattice':
      return buildLatticeEnv(ctx);
    case 'blocks':
      return buildBlocksEnv(ctx);
    case 'ribbons':
      return buildRibbonsEnv(ctx);
    case 'arch':
      return buildArchEnv(ctx, frameMode);
    case 'interfaces':
      return buildPanelEnv(ctx, frameMode);
    case 'streams':
      return buildStreamsEnv(ctx);
    case 'wave':
      return buildWaveEnv(ctx);
    case 'scatter':
      return buildScatterEnv(ctx);
    case 'stars':
      return buildStarsEnv(ctx);
    default:
      return buildDustEnv(ctx);
  }
}

/* ------------------------------------------------------------------ */
/* Text sampling                                                       */
/* ------------------------------------------------------------------ */

let sampleCanvas: HTMLCanvasElement | null = null;

function getSampleCanvas(): HTMLCanvasElement {
  if (!sampleCanvas) sampleCanvas = document.createElement('canvas');
  return sampleCanvas;
}

const PARTICLE_FONT = '"Instrument Sans Variable", "Instrument Sans", "Helvetica Neue", Arial, sans-serif';

function sampleText(
  lines: string[],
  spec: TextSpec,
  ctx: BuildContext,
  count: number,
  rng: () => number,
): Float32Array {
  const out = new Float32Array(count * 3);
  if (count <= 0) return out;

  const canvas = getSampleCanvas();
  const W = ctx.narrow ? 640 : 720;
  const H = Math.min(1760, Math.max(200, Math.round(W / ctx.aspect)));
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) return out;

  const cssFont = (size: number) => `700 ${size}px ${PARTICLE_FONT}`;
  c.font = cssFont(100);
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#ffffff';

  const maxW = W * (ctx.narrow ? Math.min(spec.fitW + 0.03, 0.92) : spec.fitW);
  const maxH = H * (ctx.narrow ? Math.min(spec.fitH + 0.045, 0.8) : spec.fitH);

  const widths = lines.map((line) => c.measureText(line).width);
  const metrics = lines.map((line) => c.measureText(line));
  const asc100 = Math.max(...metrics.map((m) => m.actualBoundingBoxAscent || 72), 68);
  const desc100 = Math.max(...metrics.map((m) => m.actualBoundingBoxDescent || 0), 4);
  const gap = 0.93;
  const fsW = (100 * maxW) / Math.max(...widths, 1);
  const fsH = (100 * maxH) / (asc100 + desc100 + (lines.length - 1) * 100 * gap);
  const fontSize = Math.min(fsW, fsH);

  c.clearRect(0, 0, W, H);
  c.font = cssFont(fontSize);
  c.fillStyle = '#ffffff';
  const lineH = fontSize * gap;
  const asc = (asc100 / 100) * fontSize;
  const desc = (desc100 / 100) * fontSize;
  const total = asc + desc + (lines.length - 1) * lineH;
  const startY = (H - total) / 2 + asc;
  for (let i = 0; i < lines.length; i += 1) {
    c.fillText(lines[i], W / 2, startY + i * lineH);
  }

  const data = c.getImageData(0, 0, W, H).data;

  const collect = (step: number): { xs: number[]; ys: number[] } => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let y = 0; y < H; y += step) {
      const row = y * W * 4;
      for (let x = 0; x < W; x += step) {
        if (data[row + x * 4 + 3] > 128) {
          xs.push(x);
          ys.push(y);
        }
      }
    }
    return { xs, ys };
  };

  let pts = collect(2);
  if (pts.xs.length < count * 1.12) pts = collect(1);
  const n = pts.xs.length;
  if (n === 0) return out;

  // Fisher–Yates shuffle with the seeded RNG.
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tx = pts.xs[i]; pts.xs[i] = pts.xs[j]; pts.xs[j] = tx;
    const ty = pts.ys[i]; pts.ys[i] = pts.ys[j]; pts.ys[j] = ty;
  }

  for (let i = 0; i < count; i += 1) {
    const k = i < n ? i : Math.floor(rng() * n);
    const jx = (rng() - 0.5) * 0.85;
    const jy = (rng() - 0.5) * 0.85;
    const px = pts.xs[k] + jx;
    const py = pts.ys[k] + jy;
    const depthRoll = rng();
    const z = depthRoll < 0.07
      ? (rng() - 0.5) * 0.85
      : (rng() - 0.5) * 0.1;
    const o = i * 3;
    out[o] = (px / W - 0.5) * ctx.visW * 0.96;
    out[o + 1] = -(py / H - 0.5) * ctx.visH * 0.96;
    out[o + 2] = z;
  }
  return out;
}

function buildTextFormation(spec: TextSpec, ctx: BuildContext, count: number, seed: number): Float32Array {
  const rng = mulberry32(seed);
  const lines = ctx.narrow && spec.narrow ? spec.narrow : spec.wide;
  const adjustedFitW = ctx.narrow && spec.narrow ? Math.min(spec.fitW + 0.035, 0.9) : spec.fitW;
  const adjustedFitH = ctx.narrow && spec.narrow ? Math.min(spec.fitH + 0.06, 0.8) : spec.fitH;
  const adjustedSpec: TextSpec = { ...spec, fitW: adjustedFitW, fitH: adjustedFitH };

  const effEnv = spec.envFrac * (ctx.narrow ? 0.62 : 1);
  const envCount = Math.min(count - 500, Math.floor(count * effEnv));
  const textCount = count - envCount;

  const out = new Float32Array(count * 3);
  const text = sampleText(lines, adjustedSpec, ctx, textCount, rng);
  out.set(text, 0);

  if (envCount > 0) {
    const exW = adjustedFitW * 0.48 * ctx.visW * 0.96 + ctx.visW * 0.022;
    const exH = adjustedFitH * 0.5 * ctx.visH * 0.96 + ctx.visH * 0.022;
    const envCtx: EnvContext = {
      ...ctx,
      count: envCount,
      rng,
      exW,
      exH,
    };
    const env = buildEnv(spec.env, envCtx);
    out.set(env, textCount * 3);
  }
  return out;
}

/**
 * Build every formation target for a given particle count and viewport.
 * Text particles occupy the first indices, environment particles the last.
 */
export function buildFormations(
  count: number,
  width: number,
  height: number,
  reduced: boolean,
): Record<FormationId, Float32Array> {
  const aspect = Math.max(0.38, width / Math.max(1, height));
  const { visW, visH } = getViewExtents(aspect);
  const ctx: BuildContext = { visW, visH, aspect, narrow: aspect < 0.82, reduced };

  const result = {} as Record<FormationId, Float32Array>;
  FORMATION_IDS.forEach((id, index) => {
    const spec = FORMATION_SPECS[id];
    if (spec.kind === 'text') {
      result[id] = buildTextFormation(spec, ctx, count, 9000 + index * 7919);
    } else {
      const rng = mulberry32(9000 + index * 7919);
      const envCtx: EnvContext = { ...ctx, count, rng, exW: 0, exH: 0 };
      result[id] = buildEnv(spec.env, envCtx);
    }
  });
  return result;
}
