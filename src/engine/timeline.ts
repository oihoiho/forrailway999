export type FormationId =
  | 'void'
  | 'nothing'
  | 'scatter'
  | 'idea'
  | 'imagine'
  | 'create'
  | 'build'
  | 'streams'
  | 'max'
  | 'wave'
  | 'identity'
  | 'arch'
  | 'phil1'
  | 'phil2'
  | 'interfaces'
  | 'detail'
  | 'intent'
  | 'lets'
  | 'aftermath';

export type TransitionStyle =
  | 'hold'
  | 'converge'
  | 'explode'
  | 'stream'
  | 'vortex'
  | 'flow'
  | 'construct';

export interface Keyframe {
  at: number;
  f: FormationId;
  style?: TransitionStyle;
}

/**
 * Every keyframe marks the end of a transition into its formation.
 * The interval from the previous keyframe uses `style`.
 */
export const KEYFRAMES: Keyframe[] = [
  { at: 0.0, f: 'void' },
  { at: 0.028, f: 'void' },
  { at: 0.066, f: 'nothing', style: 'converge' },
  { at: 0.082, f: 'nothing' },
  { at: 0.093, f: 'scatter', style: 'explode' },
  { at: 0.12, f: 'idea', style: 'converge' },
  { at: 0.158, f: 'idea' },
  { at: 0.186, f: 'imagine', style: 'stream' },
  { at: 0.204, f: 'imagine' },
  { at: 0.224, f: 'create', style: 'vortex' },
  { at: 0.25, f: 'create' },
  { at: 0.272, f: 'build', style: 'stream' },
  { at: 0.302, f: 'build' },
  { at: 0.326, f: 'streams', style: 'flow' },
  { at: 0.342, f: 'streams' },
  { at: 0.378, f: 'max', style: 'converge' },
  { at: 0.426, f: 'max' },
  { at: 0.458, f: 'wave', style: 'flow' },
  { at: 0.492, f: 'wave' },
  { at: 0.532, f: 'identity', style: 'flow' },
  { at: 0.566, f: 'identity' },
  { at: 0.59, f: 'arch', style: 'construct' },
  { at: 0.618, f: 'arch' },
  { at: 0.64, f: 'phil1', style: 'construct' },
  { at: 0.66, f: 'phil1' },
  { at: 0.674, f: 'phil2', style: 'flow' },
  { at: 0.702, f: 'phil2' },
  { at: 0.722, f: 'interfaces', style: 'construct' },
  { at: 0.748, f: 'interfaces' },
  { at: 0.772, f: 'detail', style: 'construct' },
  { at: 0.79, f: 'detail' },
  { at: 0.804, f: 'intent', style: 'flow' },
  { at: 0.84, f: 'intent' },
  { at: 0.875, f: 'lets', style: 'converge' },
  { at: 0.896, f: 'lets' },
  { at: 0.914, f: 'aftermath', style: 'explode' },
  { at: 1.0, f: 'aftermath' },
];

export const SCENES = [
  { label: 'Introduction', at: 0.0 },
  { label: 'The creative process', at: 0.158 },
  { label: 'The identity', at: 0.342 },
  { label: 'The philosophy', at: 0.566 },
  { label: 'The work', at: 0.702 },
  { label: 'The reveal', at: 0.84 },
  { label: 'The portfolio', at: 1.0 },
] as const;

export interface CameraKey {
  at: number;
  zoom: number;
  nx: number;
  ny: number;
  roll: number;
}

export const CAMERA_KEYS: CameraKey[] = [
  { at: 0.0, zoom: 0.6, nx: 0.35, ny: 0.45, roll: 0.0 },
  { at: 0.028, zoom: 0.72, nx: 0.18, ny: 0.25, roll: 0.0 },
  { at: 0.066, zoom: 0.98, nx: 0.0, ny: 0.0, roll: 0.0 },
  { at: 0.082, zoom: 1.01, nx: 0.1, ny: 0.0, roll: 0.0 },
  { at: 0.093, zoom: 0.98, nx: 0.4, ny: -0.15, roll: 0.025 },
  { at: 0.12, zoom: 0.95, nx: -0.2, ny: 0.0, roll: -0.02 },
  { at: 0.158, zoom: 1.03, nx: 0.35, ny: 0.08, roll: 0.02 },
  { at: 0.186, zoom: 1.06, nx: -0.55, ny: 0.1, roll: -0.04 },
  { at: 0.204, zoom: 1.01, nx: 0.35, ny: 0.0, roll: 0.025 },
  { at: 0.224, zoom: 1.05, nx: 0.8, ny: 0.25, roll: 0.055 },
  { at: 0.25, zoom: 1.02, nx: -0.55, ny: -0.15, roll: -0.05 },
  { at: 0.272, zoom: 1.04, nx: -0.75, ny: 0.18, roll: -0.055 },
  { at: 0.302, zoom: 0.99, nx: 0.0, ny: 0.0, roll: 0.015 },
  { at: 0.326, zoom: 1.2, nx: 1.1, ny: 0.55, roll: 0.11 },
  { at: 0.342, zoom: 1.15, nx: -0.95, ny: 0.35, roll: -0.07 },
  { at: 0.378, zoom: 1.1, nx: 0.0, ny: 0.0, roll: 0.0 },
  { at: 0.426, zoom: 0.9, nx: 0.0, ny: 0.08, roll: 0.0 },
  { at: 0.458, zoom: 1.0, nx: -0.8, ny: 0.3, roll: 0.075 },
  { at: 0.492, zoom: 1.07, nx: 0.75, ny: -0.2, roll: -0.06 },
  { at: 0.532, zoom: 0.98, nx: 0.0, ny: 0.0, roll: 0.0 },
  { at: 0.566, zoom: 1.0, nx: 0.15, ny: 0.0, roll: 0.01 },
  { at: 0.59, zoom: 1.11, nx: 0.85, ny: 0.45, roll: 0.1 },
  { at: 0.618, zoom: 1.15, nx: 1.25, ny: 0.45, roll: 0.14 },
  { at: 0.64, zoom: 1.0, nx: 0.28, ny: 0.0, roll: 0.02 },
  { at: 0.66, zoom: 0.97, nx: 0.1, ny: 0.0, roll: 0.0 },
  { at: 0.674, zoom: 1.02, nx: -0.65, ny: 0.18, roll: -0.055 },
  { at: 0.702, zoom: 0.99, nx: -0.45, ny: 0.1, roll: -0.03 },
  { at: 0.722, zoom: 1.14, nx: -1.15, ny: 0.55, roll: -0.11 },
  { at: 0.748, zoom: 1.16, nx: 0.55, ny: 0.35, roll: 0.09 },
  { at: 0.772, zoom: 0.99, nx: 0.0, ny: 0.0, roll: 0.0 },
  { at: 0.79, zoom: 0.98, nx: 0.2, ny: 0.0, roll: 0.01 },
  { at: 0.804, zoom: 1.02, nx: 0.65, ny: -0.18, roll: 0.045 },
  { at: 0.84, zoom: 0.99, nx: -0.2, ny: 0.0, roll: -0.01 },
  { at: 0.875, zoom: 1.33, nx: 0.0, ny: 0.0, roll: 0.0 },
  { at: 0.896, zoom: 1.38, nx: 0.0, ny: 0.0, roll: 0.0 },
  { at: 0.914, zoom: 1.26, nx: 0.0, ny: 0.18, roll: 0.0 },
  { at: 0.946, zoom: 0.72, nx: 0.0, ny: 0.72, roll: 0.0 },
  { at: 1.0, zoom: 0.58, nx: 0.0, ny: 0.95, roll: 0.0 },
];

export interface TimelineSegment {
  a: FormationId;
  b: FormationId;
  t: number;
  style: TransitionStyle;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function getSegment(p: number): TimelineSegment {
  if (p <= 0) return { a: 'void', b: 'void', t: 0, style: 'hold' };
  if (p >= 1) return { a: 'aftermath', b: 'aftermath', t: 0, style: 'hold' };

  let lo = 0;
  let hi = KEYFRAMES.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (KEYFRAMES[mid].at <= p) lo = mid;
    else hi = mid;
  }
  const prev = KEYFRAMES[lo];
  const next = KEYFRAMES[lo + 1];
  if (!next) return { a: prev.f, b: prev.f, t: 0, style: 'hold' };
  const span = next.at - prev.at;
  const raw = span > 1e-7 ? clamp01((p - prev.at) / span) : 1;
  const a = prev.f;
  const b = next.f;
  if (a === b) {
    return { a, b, t: 0, style: 'hold' };
  }
  return { a, b, t: raw, style: next.style ?? 'stream' };
}

export function getCameraAt(p: number): CameraKey {
  if (p <= CAMERA_KEYS[0].at) return CAMERA_KEYS[0];
  const last = CAMERA_KEYS[CAMERA_KEYS.length - 1];
  if (p >= last.at) return last;
  let lo = 0;
  let hi = CAMERA_KEYS.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (CAMERA_KEYS[mid].at <= p) lo = mid;
    else hi = mid;
  }
  const a = CAMERA_KEYS[lo];
  const b = CAMERA_KEYS[lo + 1];
  const f = easeInOutCubic(clamp01((p - a.at) / (b.at - a.at)));
  return {
    at: p,
    zoom: a.zoom + (b.zoom - a.zoom) * f,
    nx: a.nx + (b.nx - a.nx) * f,
    ny: a.ny + (b.ny - a.ny) * f,
    roll: a.roll + (b.roll - a.roll) * f,
  };
}

export function getSceneIndex(p: number): number {
  if (p < 0.158) return 0;
  if (p < 0.342) return 1;
  if (p < 0.566) return 2;
  if (p < 0.702) return 3;
  if (p < 0.84) return 4;
  if (p < 0.95) return 5;
  return 6;
}

export interface FilmLighting {
  brightness: number;
  opacity: number;
  flash: number;
  glow: number;
  trail: number;
  noise: number;
  spring: number;
}

/** Global brightness, particle trail strength and screen glow for a film position. */
export function getLighting(p: number, reduced: boolean): FilmLighting {
  let brightness = 0.92;
  let opacity = 1;
  let trail = 0.75;

  // Opening: almost dark, a few points emerge.
  if (p < 0.04) {
    const t = smoothstep(0, 0.032, p);
    opacity = 0.28 + 0.56 * t;
    brightness = 0.55 + 0.35 * t;
    trail = 0.2;
  }
  // Scene 2 and beyond: the field gets richer.
  brightness += 0.08 * smoothstep(0.16, 0.34, p);
  brightness += 0.08 * smoothstep(0.56, 0.72, p);
  brightness += 0.16 * smoothstep(0.7, 0.84, p);

  // Reveal rush and climax.
  brightness += 1.15 * smoothstep(0.84, 0.89, p);
  brightness += 0.85 * smoothstep(0.885, 0.897, p);

  // After the explosion: calm, dim field while the portfolio rises.
  if (p > 0.897) {
    const t = smoothstep(0.897, 0.955, p);
    brightness = 2.9 - 2.2 * t;
    opacity = 1 - 0.28 * smoothstep(0.93, 1.0, p);
    trail = 0.75 - 0.6 * smoothstep(0.9, 0.96, p);
  }
  if (p > 0.955) {
    const t = smoothstep(0.955, 1.0, p);
    brightness = 0.7 - 0.12 * t;
  }

  const flashPeak = reduced ? 0.22 : 0.82;
  const flash = smoothstep(0.888, 0.898, p) * (1 - smoothstep(0.898, 0.94, p)) * flashPeak;
  const glow =
    smoothstep(0.84, 0.89, p) * (1 - smoothstep(0.9, 0.94, p)) * (reduced ? 0.08 : 0.2) +
    flash * 0.35;

  const noise = 0.12 + 0.55 * smoothstep(0.15, 0.75, p);
  const spring = 24 + 8 * smoothstep(0.82, 0.89, p);
  if (reduced) trail *= 0.25;

  return { brightness, opacity, flash, glow, trail, noise, spring };
}
