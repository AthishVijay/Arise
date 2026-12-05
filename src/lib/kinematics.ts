/**
 * 2D skeletal kinematics for the tutorial animation engine.
 *
 * Coordinate system: SVG (y grows downward). Angles are absolute, in degrees:
 *   0 = up, 90 = forward (+x, the direction the figure faces), 180 = down, 270 = backward.
 * Limbs are either posed by absolute segment angles, or by an end-effector
 * target solved with two-bone inverse kinematics (keeps hands/feet planted).
 */
export type Vec = [number, number];

export const SEG = { torso: 56, neck: 9, head: 10.5, upperArm: 31, forearm: 29, thigh: 45, shin: 43, foot: 15 } as const;

export type Bend = 'front' | 'back' | 'up' | 'down';
export interface LimbAngles { a: number; b: number }
export interface LimbTarget { t: Vec; bend: Bend }
export type Limb = LimbAngles | LimbTarget;
export type LegLimb = Limb & { /** foot angle (default 104: forward, toes slightly down) */ f?: number; /** fixed toe point overrides f */ toe?: Vec };

export interface PoseSpec {
  hip: Vec;
  torso: number;
  head?: number;
  arm: Limb;
  arm2?: Limb;
  leg: LegLimb;
  leg2?: LegLimb;
}

export interface SolvedLimb { root: Vec; mid: Vec; end: Vec; tip?: Vec }
export interface SolvedPose {
  hip: Vec;
  shoulder: Vec;
  neck: Vec;
  head: Vec;
  arms: [SolvedLimb, SolvedLimb]; // near, far
  legs: [SolvedLimb, SolvedLimb];
  /** true when an IK target was out of reach and had to be clamped */
  clamped: boolean;
}

const rad = (d: number) => (d * Math.PI) / 180;
export const dir = (deg: number): Vec => [Math.sin(rad(deg)), -Math.cos(rad(deg))];
const add = (p: Vec, v: Vec, s = 1): Vec => [p[0] + v[0] * s, p[1] + v[1] * s];
export const dist = (p: Vec, q: Vec) => Math.hypot(q[0] - p[0], q[1] - p[1]);

const isTarget = (l: Limb): l is LimbTarget => (l as LimbTarget).t !== undefined;

/** Two-bone IK. Returns the middle joint; `clamped` if the target was unreachable. */
export function solveTwoBone(root: Vec, target: Vec, a: number, b: number, bend: Bend): { mid: Vec; end: Vec; clamped: boolean } {
  const raw = dist(root, target);
  const min = Math.abs(a - b) + 0.01;
  const max = a + b - 0.01;
  const d = Math.min(max, Math.max(min, raw || min));
  const clamped = raw > max + 0.5 || raw < min - 0.5;
  const u: Vec = raw > 1e-6 ? [(target[0] - root[0]) / raw, (target[1] - root[1]) / raw] : [0, 1];
  const end = add(root, u, d);
  const cosA = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
  const sinA = Math.sqrt(1 - cosA * cosA);
  const p1: Vec = [-u[1], u[0]];
  const p2: Vec = [u[1], -u[0]];
  const c1 = add(add(root, u, a * cosA), p1, a * sinA);
  const c2 = add(add(root, u, a * cosA), p2, a * sinA);
  const pick = (m1: Vec, m2: Vec): Vec => {
    switch (bend) {
      case 'front': return m1[0] >= m2[0] ? m1 : m2;
      case 'back': return m1[0] <= m2[0] ? m1 : m2;
      case 'up': return m1[1] <= m2[1] ? m1 : m2;
      case 'down': return m1[1] >= m2[1] ? m1 : m2;
    }
  };
  return { mid: pick(c1, c2), end, clamped };
}

function solveLimb(root: Vec, limb: Limb, a: number, b: number): { mid: Vec; end: Vec; clamped: boolean } {
  if (isTarget(limb)) return solveTwoBone(root, limb.t, a, b, limb.bend);
  const mid = add(root, dir(limb.a), a);
  return { mid, end: add(mid, dir(limb.b), b), clamped: false };
}

export function solvePose(p: PoseSpec): SolvedPose {
  const shoulder = add(p.hip, dir(p.torso), SEG.torso);
  const headAngle = p.head ?? p.torso;
  const neck = add(shoulder, dir(headAngle), SEG.neck);
  const head = add(neck, dir(headAngle), SEG.head);
  let clamped = false;

  const arm = (l: Limb): SolvedLimb => {
    const s = solveLimb(shoulder, l, SEG.upperArm, SEG.forearm);
    clamped ||= s.clamped;
    return { root: shoulder, mid: s.mid, end: s.end };
  };
  const leg = (l: LegLimb): SolvedLimb => {
    const s = solveLimb(p.hip, l, SEG.thigh, SEG.shin);
    clamped ||= s.clamped;
    const tip = l.toe ?? add(s.end, dir(l.f ?? 104), SEG.foot);
    return { root: p.hip, mid: s.mid, end: s.end, tip };
  };

  return {
    hip: p.hip, shoulder, neck, head,
    arms: [arm(p.arm), arm(p.arm2 ?? p.arm)],
    legs: [leg(p.leg), leg(p.leg2 ?? p.leg)],
    clamped,
  };
}

// ─── Interpolation ─────────────────────────────────────────────────────────

/** Recursively interpolate numeric leaves; non-numeric leaves come from `a`. */
export function lerpSpec<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number' && typeof b === 'number') return (a + (b - a) * t) as T;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => lerpSpec(v, b[i], t)) as T;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(a as object)) {
      const av = (a as Record<string, unknown>)[k];
      const bv = (b as Record<string, unknown>)[k];
      out[k] = bv === undefined ? av : lerpSpec(av, bv, t);
    }
    return out as T;
  }
  return a;
}

export const easeInOut = (t: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;

/** Structural check: two specs can be interpolated if limb modes match. */
export function compatible(a: unknown, b: unknown): boolean {
  if (typeof a === 'number') return typeof b === 'number';
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => compatible(v, b[i]));
  if (a && typeof a === 'object') {
    if (!b || typeof b !== 'object') return false;
    const ka = Object.keys(a).filter((k) => typeof (a as Record<string, unknown>)[k] !== 'string').sort();
    const kb = Object.keys(b).filter((k) => typeof (b as Record<string, unknown>)[k] !== 'string').sort();
    return ka.join() === kb.join() && ka.every((k) => compatible((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return true;
}
