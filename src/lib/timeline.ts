import type { TutorialAnimation } from '../data/animations';
import { easeInOut, lerpSpec, solvePose, type PoseSpec, type SolvedPose } from './kinematics';

export interface FrameWindow { index: number; start: number; holdEnd: number; end: number }

/** Start/end times (ms) for every keyframe's hold + move segment. */
export function frameWindows(anim: TutorialAnimation): FrameWindow[] {
  let t = 0;
  return anim.frames.map((f, index) => {
    const start = t;
    const holdEnd = start + (f.hold ?? 0);
    t = holdEnd + f.move;
    return { index, start, holdEnd, end: t };
  });
}

export const totalDuration = (anim: TutorialAnimation) => frameWindows(anim).at(-1)!.end;

export interface Sample { pose: PoseSpec; solved: SolvedPose; stage: number; moving: boolean }

/** Pose at time `ms` (wraps around: continuous loop back to the start). */
export function sampleAt(anim: TutorialAnimation, ms: number): Sample {
  const wins = frameWindows(anim);
  const total = wins.at(-1)!.end;
  const t = ((ms % total) + total) % total;
  const w = wins.find((x) => t < x.end) ?? wins.at(-1)!;
  const from = anim.frames[w.index];
  if (t < w.holdEnd) return { pose: from.pose, solved: solvePose(from.pose), stage: w.index, moving: false };
  const to = anim.frames[(w.index + 1) % anim.frames.length];
  const u = easeInOut((t - w.holdEnd) / Math.max(1, w.end - w.holdEnd));
  const pose = lerpSpec(from.pose, to.pose, u);
  return { pose, solved: solvePose(pose), stage: w.index, moving: true };
}
