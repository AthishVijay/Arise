import { describe, expect, it } from 'vitest';
import { ANIMATIONS, ANIMATION_MAP, NO_ANIMATION_REASON } from '../data/animations';
import { EXERCISES } from '../data/exercises';
import { TECHNIQUE } from '../data/technique';
import { compatible, dist, lerpSpec, solvePose, solveTwoBone, SEG } from '../lib/kinematics';
import { frameWindows, sampleAt, totalDuration } from '../lib/timeline';

const finite = (v: unknown): boolean => (Array.isArray(v) ? v.every(finite) : typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(finite) : true);

describe('kinematics', () => {
  it('two-bone IK reaches reachable targets exactly', () => {
    const r = solveTwoBone([0, 0], [30, 40], 31, 29, 'front');
    expect(dist(r.end, [30, 40])).toBeLessThan(0.01);
    expect(dist([0, 0], r.mid)).toBeCloseTo(31, 3);
    expect(dist(r.mid, r.end)).toBeCloseTo(29, 3);
    expect(r.clamped).toBe(false);
  });
  it('flags unreachable targets', () => {
    expect(solveTwoBone([0, 0], [200, 0], 31, 29, 'front').clamped).toBe(true);
  });
  it('bend hint picks the requested side', () => {
    const f = solveTwoBone([0, 0], [0, 80], SEG.thigh, SEG.shin, 'front');
    const b = solveTwoBone([0, 0], [0, 80], SEG.thigh, SEG.shin, 'back');
    expect(f.mid[0]).toBeGreaterThan(0);
    expect(b.mid[0]).toBeLessThan(0);
  });
  it('lerp interpolates numbers and keeps strings', () => {
    expect(lerpSpec({ a: 0, t: [0, 10], bend: 'up' }, { a: 10, t: [10, 20], bend: 'down' }, 0.5)).toEqual({ a: 5, t: [5, 15], bend: 'up' });
  });
});

describe('animation library', () => {
  it('every animation maps to a real exercise with technique content', () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    for (const a of ANIMATIONS) expect(ids.has(a.id), a.id).toBe(true);
    for (const e of EXERCISES) expect(TECHNIQUE[e.id], e.id).toBeDefined();
  });
  it('exercises without animation have an honest reason or default message path', () => {
    for (const id of Object.keys(NO_ANIMATION_REASON)) expect(ANIMATION_MAP.has(id)).toBe(false);
  });
  it('covers the foundational beginner movements', () => {
    for (const id of ['goblet-squat', 'push-up', 'db-rdl', 'lat-pulldown', 'seated-cable-row', 'machine-chest-press', 'leg-press', 'plank', 'glute-bridge', 'db-shoulder-press', 'dead-bug'])
      expect(ANIMATION_MAP.has(id), id).toBe(true);
  });
  for (const anim of ANIMATIONS) {
    describe(anim.id, () => {
      it('has ≥2 stages with interpolation-compatible poses', () => {
        expect(anim.frames.length).toBeGreaterThanOrEqual(2);
        anim.frames.forEach((f, i) => expect(compatible(f.pose, anim.frames[(i + 1) % anim.frames.length].pose), `${anim.id} frame ${i}`).toBe(true));
      });
      it('keyframes solve without clamping and stay above the floor', () => {
        for (const f of anim.frames) {
          const s = solvePose(f.pose);
          expect(s.clamped, `${anim.id} · ${f.stage} IK out of reach`).toBe(false);
          expect(finite(s)).toBe(true);
          const pts = [s.head, s.shoulder, s.hip, ...s.arms.flatMap((l) => [l.mid, l.end]), ...s.legs.flatMap((l) => [l.mid, l.end, l.tip!])];
          for (const p of pts) expect(p[1], `${anim.id} · ${f.stage} below floor`).toBeLessThanOrEqual(216);
        }
      });
      it('loops continuously and samples finite poses', () => {
        const total = totalDuration(anim);
        expect(total).toBeGreaterThan(1000);
        for (let t = 0; t < total * 1.5; t += 97) expect(finite(sampleAt(anim, t).solved)).toBe(true);
        expect(sampleAt(anim, 0).stage).toBe(0);
        expect(sampleAt(anim, total).stage).toBe(0); // wraps to start
        expect(frameWindows(anim)[0].start).toBe(0);
      });
    });
  }
});
