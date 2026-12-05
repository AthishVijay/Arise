/**
 * ARISE tutorial animation library — original keyframed movement definitions.
 *
 * Every animation is a side (sagittal) view. Movements whose key action happens
 * in the frontal/transverse plane (e.g. lateral raises, flys, anti-rotation
 * presses) or that need spinal flexion (cat–cow) are deliberately NOT animated
 * here, because a side-view figure would misrepresent them. Those exercises
 * show the full written tutorial instead (see `hasAnimation`).
 *
 * Scene: viewBox 0 0 320 240, floor at y = 214, figure faces right (+x).
 */
import type { LegLimb, Limb, PoseSpec, Vec } from '../lib/kinematics';

export type Prop =
  | { kind: 'bench'; x: number; y: number; w: number; h?: number; angle?: number; legs?: boolean }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; angle?: number; tone?: 'frame' | 'pad' }
  | { kind: 'line'; from: Vec; to: Vec; tone?: 'frame' | 'cable' | 'pad' }
  | { kind: 'circle'; c: Vec; r: number; tone?: 'frame' | 'pad' }
  | { kind: 'dumbbell'; at: 'hand' | 'hand2'; vertical?: boolean }
  | { kind: 'barbell'; at: 'hand' | 'shoulder' | 'hip'; offset?: Vec }
  | { kind: 'cable'; from: Vec; at: 'hand' | 'ankle' }
  | { kind: 'handle'; at: 'hand' }
  | { kind: 'roller'; at: 'ankle' | 'knee'; side: 1 | -1 }
  | { kind: 'plate'; at: 'foot' }
  | { kind: 'shoulderPad' }
  | { kind: 'kneePad' };

export interface Keyframe {
  stage: string;
  cue: string;
  pose: PoseSpec;
  /** ms held at this pose */
  hold?: number;
  /** ms to move to the next keyframe (last → first loops) */
  move: number;
}

export interface TutorialAnimation {
  id: string;
  props: Prop[];
  frames: Keyframe[];
  /** optional deck/floor line override (e.g. treadmill) */
  floor?: { from: Vec; to: Vec };
}

const G = 214; // floor
const STAND_ANKLE: Vec = [150, 209];
const standLeg = (bend: 'front' | 'back' = 'front'): LegLimb => ({ t: STAND_ANKLE, bend });
const T = (x: number, y: number, bend: 'front' | 'back' | 'up' | 'down'): Limb => ({ t: [x, y], bend });
const A = (a: number, b: number): Limb => ({ a, b });
const flatBench = (x: number, w: number, top = 176): Prop => ({ kind: 'bench', x, y: top, w, legs: true });

// ── Squat pattern ─────────────────────────────────────────────────────────
const gobletSquat: TutorialAnimation = {
  id: 'goblet-squat',
  props: [{ kind: 'dumbbell', at: 'hand', vertical: true }],
  frames: [
    { stage: 'Start', cue: 'Stand tall, dumbbell held vertically at the chest.', hold: 700, move: 1700,
      pose: { hip: [148, 122], torso: 3, head: 2, arm: A(165, 15), leg: standLeg() } },
    { stage: 'Descent', cue: 'Sit down and slightly back; knees track over toes.', move: 900,
      pose: { hip: [138, 146], torso: 16, head: 8, arm: A(177, 27), leg: standLeg() } },
    { stage: 'Bottom', cue: 'Thighs near parallel, chest up, heels down.', hold: 500, move: 1300,
      pose: { hip: [127, 165], torso: 28, head: 12, arm: A(190, 40), leg: standLeg() } },
    { stage: 'Drive up', cue: 'Push the floor away through the whole foot.', move: 900,
      pose: { hip: [138, 146], torso: 16, head: 8, arm: A(177, 27), leg: standLeg() } },
  ],
};

const backSquat: TutorialAnimation = {
  id: 'barbell-back-squat',
  props: [{ kind: 'rect', x: 196, y: 40, w: 6, h: 174, tone: 'frame' }, { kind: 'rect', x: 186, y: 150, w: 26, h: 4, tone: 'frame' }, { kind: 'barbell', at: 'shoulder', offset: [-6, 3] }],
  frames: [
    { stage: 'Start', cue: 'Bar across the upper back, brace your midsection.', hold: 700, move: 1800,
      pose: { hip: [148, 122], torso: 5, head: 3, arm: A(205, 10), leg: standLeg() } },
    { stage: 'Descent', cue: 'Hips and knees bend together; keep the bar over mid-foot.', move: 1000,
      pose: { hip: [137, 146], torso: 22, head: 10, arm: A(222, 27), leg: standLeg() } },
    { stage: 'Bottom', cue: 'Reach depth you control with a neutral spine.', hold: 450, move: 1400,
      pose: { hip: [123, 167], torso: 40, head: 18, arm: A(240, 45), leg: standLeg() } },
    { stage: 'Drive up', cue: 'Drive up, chest and hips rising together.', move: 1000,
      pose: { hip: [137, 146], torso: 22, head: 10, arm: A(222, 27), leg: standLeg() } },
  ],
};

const splitSquat: TutorialAnimation = {
  id: 'split-squat',
  props: [{ kind: 'dumbbell', at: 'hand' }],
  frames: [
    { stage: 'Start', cue: 'Long staggered stance, back heel lifted, torso tall.', hold: 700, move: 1600,
      pose: { hip: [140, 128], torso: 3, arm: A(182, 180), leg: { t: [175, 209], bend: 'front' }, leg2: { t: [104, 199], bend: 'down', toe: [94, 213] } } },
    { stage: 'Lower', cue: 'Drop straight down until the back knee nears the floor.', hold: 450, move: 1300,
      pose: { hip: [137, 165], torso: 4, arm: A(182, 180), leg: { t: [175, 209], bend: 'front' }, leg2: { t: [106, 200], bend: 'down', toe: [94, 213] } } },
  ],
};

const legPress: TutorialAnimation = {
  id: 'leg-press',
  props: [
    { kind: 'rect', x: 52, y: 100, w: 8, h: 84, angle: -20, tone: 'pad' },
    { kind: 'rect', x: 66, y: 172, w: 54, h: 8, tone: 'pad' },
    { kind: 'line', from: [92, 180], to: [92, G], tone: 'frame' },
    { kind: 'line', from: [120, 196], to: [250, 196], tone: 'frame' },
    { kind: 'plate', at: 'foot' },
  ],
  frames: [
    { stage: 'Start', cue: 'Back and hips flat on the pad, legs extended (knees soft).', hold: 600, move: 1700,
      pose: { hip: [98, 168], torso: 335, head: 345, arm: T(100, 160, 'down'), leg: { t: [183, 150], bend: 'up', f: 2 } } },
    { stage: 'Lower', cue: 'Bend knees toward the chest under control.', hold: 400, move: 1300,
      pose: { hip: [98, 168], torso: 335, head: 345, arm: T(100, 160, 'down'), leg: { t: [148, 148], bend: 'up', f: 2 } } },
  ],
};

const legExtension: TutorialAnimation = {
  id: 'leg-extension',
  props: [
    { kind: 'rect', x: 92, y: 172, w: 74, h: 8, tone: 'pad' },
    { kind: 'rect', x: 94, y: 100, w: 8, h: 74, angle: -8, tone: 'pad' },
    { kind: 'line', from: [130, 180], to: [130, G], tone: 'frame' },
    { kind: 'roller', at: 'ankle', side: -1 },
  ],
  frames: [
    { stage: 'Start', cue: 'Knees aligned with the pivot, pad on the front of the ankles.', hold: 500, move: 1400,
      pose: { hip: [120, 166], torso: 352, arm: T(128, 165, 'down'), leg: { a: 90, b: 172, f: 95 } } },
    { stage: 'Extend', cue: 'Straighten the knees smoothly; pause briefly.', hold: 500, move: 1700,
      pose: { hip: [120, 166], torso: 352, arm: T(128, 165, 'down'), leg: { a: 90, b: 96, f: 10 } } },
  ],
};

// ── Hinge / glutes / hamstrings ───────────────────────────────────────────
const rdl: TutorialAnimation = {
  id: 'db-rdl',
  props: [{ kind: 'dumbbell', at: 'hand' }],
  frames: [
    { stage: 'Start', cue: 'Stand tall, dumbbells in front of the thighs, knees soft.', hold: 700, move: 1900,
      pose: { hip: [148, 123], torso: 2, head: 2, arm: A(180, 180), leg: standLeg() } },
    { stage: 'Hinge', cue: 'Push hips back; dumbbells slide down the legs; back flat.', move: 900,
      pose: { hip: [130, 127], torso: 36, head: 38, arm: A(180, 180), leg: standLeg() } },
    { stage: 'End range', cue: 'Stop at a strong hamstring stretch, spine neutral.', hold: 500, move: 1100,
      pose: { hip: [112, 131], torso: 68, head: 70, arm: A(180, 180), leg: standLeg() } },
    { stage: 'Stand', cue: 'Drive hips forward to stand tall.', move: 900,
      pose: { hip: [130, 127], torso: 36, head: 38, arm: A(180, 180), leg: standLeg() } },
  ],
};

const gluteBridge: TutorialAnimation = {
  id: 'glute-bridge',
  props: [{ kind: 'rect', x: 50, y: 210, w: 200, h: 4, tone: 'pad' }],
  frames: [
    { stage: 'Start', cue: 'Lie on your back, knees bent, feet flat near the hips.', hold: 600, move: 1300,
      pose: { hip: [150, 204], torso: 270, head: 270, arm: A(90, 90), leg: { t: [204, 206], bend: 'up', toe: [219, 212] } } },
    { stage: 'Lift', cue: 'Drive through the heels; hips rise to a straight line.', hold: 800, move: 1500,
      pose: { hip: [143, 180], torso: 243, head: 255, arm: A(90, 90), leg: { t: [204, 206], bend: 'up', toe: [219, 212] } } },
  ],
};

const hipThrust: TutorialAnimation = {
  id: 'hip-thrust',
  props: [flatBench(28, 64), { kind: 'barbell', at: 'hip', offset: [2, -14] }],
  frames: [
    { stage: 'Start', cue: 'Upper back on the bench edge, padded bar over the hips.', hold: 600, move: 1400,
      pose: { hip: [128, 200], torso: 295, head: 305, arm: T(127, 187, 'up'), leg: { t: [180, 207], bend: 'up', toe: [194, 212] } } },
    { stage: 'Lockout', cue: 'Drive hips up until the torso is level; chin tucked.', hold: 700, move: 1500,
      pose: { hip: [133, 174], torso: 272, head: 290, arm: T(134, 161, 'up'), leg: { t: [180, 207], bend: 'up', toe: [194, 212] } } },
  ],
};

const lyingLegCurl: TutorialAnimation = {
  id: 'lying-leg-curl',
  props: [{ kind: 'bench', x: 70, y: 176, w: 150, legs: true }, { kind: 'roller', at: 'ankle', side: 1 }],
  frames: [
    { stage: 'Start', cue: 'Lie face down, knees just off the bench, pad above the heels.', hold: 500, move: 1400,
      pose: { hip: [120, 170], torso: 90, head: 100, arm: A(175, 85), leg: { a: 268, b: 272, f: 190 } } },
    { stage: 'Curl', cue: 'Curl heels toward the glutes; hips stay down.', hold: 400, move: 1700,
      pose: { hip: [120, 170], torso: 90, head: 100, arm: A(175, 85), leg: { a: 268, b: 352, f: 80 } } },
  ],
};

const seatedLegCurl: TutorialAnimation = {
  id: 'seated-leg-curl',
  props: [
    { kind: 'rect', x: 92, y: 172, w: 74, h: 8, tone: 'pad' },
    { kind: 'rect', x: 94, y: 100, w: 8, h: 74, angle: -10, tone: 'pad' },
    { kind: 'rect', x: 128, y: 150, w: 40, h: 7, tone: 'pad' },
    { kind: 'line', from: [130, 180], to: [130, G], tone: 'frame' },
    { kind: 'roller', at: 'ankle', side: 1 },
  ],
  frames: [
    { stage: 'Start', cue: 'Legs extended, pad behind the lower legs, thigh pad snug.', hold: 500, move: 1400,
      pose: { hip: [120, 166], torso: 350, arm: T(140, 150, 'down'), leg: { a: 90, b: 96, f: 10 } } },
    { stage: 'Curl', cue: 'Curl the pad down and back under the seat.', hold: 400, move: 1700,
      pose: { hip: [120, 166], torso: 350, arm: T(140, 150, 'down'), leg: { a: 90, b: 200, f: 105 } } },
  ],
};

const cableKickback: TutorialAnimation = {
  id: 'cable-kickback',
  props: [{ kind: 'rect', x: 220, y: 30, w: 8, h: 184, tone: 'frame' }, { kind: 'cable', from: [220, 205], at: 'ankle' }],
  frames: [
    { stage: 'Start', cue: 'Hold the frame, slight forward lean, cuff on the working ankle.', hold: 500, move: 1300,
      pose: { hip: [146, 124], torso: 18, head: 14, arm: T(205, 106, 'down'), leg: { a: 178, b: 180 }, leg2: { t: [150, 209], bend: 'front' } } },
    { stage: 'Kick back', cue: 'Extend the hip back without arching the lower back.', hold: 500, move: 1500,
      pose: { hip: [146, 124], torso: 18, head: 14, arm: T(205, 106, 'down'), leg: { a: 215, b: 222 }, leg2: { t: [150, 209], bend: 'front' } } },
  ],
};

// ── Push ──────────────────────────────────────────────────────────────────
const pushUp: TutorialAnimation = {
  id: 'push-up',
  props: [],
  frames: [
    { stage: 'Top', cue: 'Hands under shoulders, body in one straight line.', hold: 600, move: 1500,
      pose: { hip: [147, 171], torso: 70.5, head: 76, arm: T(200, 212, 'up'), leg: { t: [64, 200], bend: 'down', toe: [70, 213] } } },
    { stage: 'Lower', cue: 'Lower the chest toward the floor, elbows ~45°.', hold: 350, move: 1200,
      pose: { hip: [151.7, 192.7], torso: 85.2, head: 88, arm: T(200, 212, 'up'), leg: { t: [64, 200], bend: 'down', toe: [70, 213] } } },
  ],
};

const plank: TutorialAnimation = {
  id: 'plank',
  props: [{ kind: 'rect', x: 50, y: 210, w: 210, h: 4, tone: 'pad' }],
  frames: [
    { stage: 'Setup', cue: 'Forearms down, elbows under shoulders, knees on the mat.', hold: 900, move: 1200,
      pose: { hip: [150, 181], torso: 90, head: 95, arm: A(180, 90), leg: { t: [80, 205], bend: 'down', toe: [70, 211] } } },
    { stage: 'Plank', cue: 'Lift the knees; body forms one straight line.', hold: 2600, move: 300,
      pose: { hip: [151.1, 189.2], torso: 81.6, head: 86, arm: A(180, 90), leg: { t: [64, 202], bend: 'down', toe: [70, 213] } } },
    { stage: 'Breathe', cue: 'Hold, breathing slowly — hips do not sag.', hold: 2200, move: 1200,
      pose: { hip: [151.1, 188.6], torso: 81.4, head: 86, arm: A(180, 90), leg: { t: [64, 202], bend: 'down', toe: [70, 213] } } },
  ],
};

const benchPress: TutorialAnimation = {
  id: 'db-bench-press',
  props: [flatBench(48, 124), { kind: 'dumbbell', at: 'hand' }],
  frames: [
    { stage: 'Start', cue: 'Dumbbells over the chest, arms extended, feet planted.', hold: 600, move: 1600,
      pose: { hip: [136, 170], torso: 270, head: 270, arm: T(88, 112, 'down'), leg: { t: [178, 207], bend: 'up', toe: [192, 212] } } },
    { stage: 'Lower', cue: 'Lower to the sides of the chest, elbows ~45° from the body.', hold: 350, move: 1300,
      pose: { hip: [136, 170], torso: 270, head: 270, arm: T(97, 150, 'down'), leg: { t: [178, 207], bend: 'up', toe: [192, 212] } } },
  ],
};

const inclinePress: TutorialAnimation = {
  id: 'incline-db-press',
  props: [{ kind: 'line', from: [146, 174], to: [92, 143], tone: 'pad' }, { kind: 'rect', x: 132, y: 172, w: 44, h: 8, tone: 'pad' }, { kind: 'line', from: [150, 180], to: [150, G], tone: 'frame' }, { kind: 'line', from: [104, 150], to: [100, G], tone: 'frame' }, { kind: 'dumbbell', at: 'hand' }],
  frames: [
    { stage: 'Start', cue: 'Bench at ~30°, dumbbells over the upper chest.', hold: 600, move: 1600,
      pose: { hip: [146, 166], torso: 300, head: 305, arm: T(102, 82, 'down'), leg: { t: [192, 207], bend: 'up', toe: [205, 212] } } },
    { stage: 'Lower', cue: 'Lower under control to upper-chest level.', hold: 350, move: 1300,
      pose: { hip: [146, 166], torso: 300, head: 305, arm: T(112, 120, 'down'), leg: { t: [192, 207], bend: 'up', toe: [205, 212] } } },
  ],
};

const machineChestPress: TutorialAnimation = {
  id: 'machine-chest-press',
  props: [
    { kind: 'rect', x: 104, y: 88, w: 8, h: 86, tone: 'pad' },
    { kind: 'rect', x: 104, y: 172, w: 50, h: 8, tone: 'pad' },
    { kind: 'line', from: [128, 180], to: [128, G], tone: 'frame' },
    { kind: 'handle', at: 'hand' },
  ],
  frames: [
    { stage: 'Start', cue: 'Back on the pad, handles at mid-chest height.', hold: 500, move: 1400,
      pose: { hip: [122, 167], torso: 0, arm: T(140, 122, 'back'), leg: { t: [170, 207], bend: 'up', toe: [184, 212] } } },
    { stage: 'Press', cue: 'Press forward until arms are nearly straight.', hold: 400, move: 1600,
      pose: { hip: [122, 167], torso: 0, arm: T(179, 122, 'down'), leg: { t: [170, 207], bend: 'up', toe: [184, 212] } } },
  ],
};

const seatedPressFrames = (machine: boolean): Keyframe[] => [
  { stage: 'Start', cue: machine ? 'Handles at shoulder height, back on the pad.' : 'Dumbbells at shoulder height, elbows slightly forward.', hold: 500, move: 1500,
    pose: { hip: [130, 170], torso: 2, arm: T(151, 110, 'front'), leg: { t: [178, 207], bend: 'up', toe: [192, 212] } } },
  { stage: 'Press', cue: 'Press overhead in a near-vertical line.', move: 700,
    pose: { hip: [130, 170], torso: 2, arm: T(146, 82, 'front'), leg: { t: [178, 207], bend: 'up', toe: [192, 212] } } },
  { stage: 'Top', cue: 'Arms nearly straight overhead, ribs down.', hold: 400, move: 1500,
    pose: { hip: [130, 170], torso: 2, arm: T(140, 56, 'front'), leg: { t: [178, 207], bend: 'up', toe: [192, 212] } } },
];
const seatProps: Prop[] = [{ kind: 'rect', x: 104, y: 84, w: 8, h: 90, tone: 'pad' }, { kind: 'bench', x: 104, y: 176, w: 56, legs: true }];
const dbShoulderPress: TutorialAnimation = { id: 'db-shoulder-press', props: [...seatProps, { kind: 'dumbbell', at: 'hand' }], frames: seatedPressFrames(false) };
const machineShoulderPress: TutorialAnimation = { id: 'machine-shoulder-press', props: [...seatProps, { kind: 'handle', at: 'hand' }], frames: seatedPressFrames(true) };

const benchDip: TutorialAnimation = {
  id: 'bench-dip',
  props: [flatBench(36, 70)],
  frames: [
    { stage: 'Top', cue: 'Hands on the bench edge, arms straight, hips close to the bench.', hold: 500, move: 1400,
      pose: { hip: [108, 173], torso: 2, arm: T(102, 176, 'back'), leg: { t: [172, 207], bend: 'up', toe: [186, 212] } } },
    { stage: 'Lower', cue: 'Bend the elbows to about 90° — no deeper.', hold: 300, move: 1200,
      pose: { hip: [108, 194], torso: 2, arm: T(102, 176, 'back'), leg: { t: [172, 207], bend: 'up', toe: [186, 212] } } },
  ],
};

const tricepsPushdown: TutorialAnimation = {
  id: 'triceps-pushdown',
  props: [{ kind: 'rect', x: 222, y: 18, w: 8, h: 196, tone: 'frame' }, { kind: 'circle', c: [218, 24], r: 5, tone: 'frame' }, { kind: 'cable', from: [218, 24], at: 'hand' }, { kind: 'handle', at: 'hand' }],
  frames: [
    { stage: 'Start', cue: 'Elbows pinned to the sides, forearms about horizontal.', hold: 400, move: 1200,
      pose: { hip: [146, 122], torso: 10, head: 6, arm: A(172, 70), leg: standLeg() } },
    { stage: 'Extend', cue: 'Push down until the arms are straight; elbows stay still.', hold: 400, move: 1500,
      pose: { hip: [146, 122], torso: 10, head: 6, arm: A(172, 176), leg: standLeg() } },
  ],
};

const overheadTriceps: TutorialAnimation = {
  id: 'overhead-triceps-ext',
  props: [...seatProps, { kind: 'dumbbell', at: 'hand', vertical: true }],
  frames: [
    { stage: 'Start', cue: 'Dumbbell overhead in both hands, elbows forward.', hold: 400, move: 1600,
      pose: { hip: [130, 170], torso: 2, arm: A(352, 360), leg: { t: [178, 207], bend: 'up', toe: [192, 212] } } },
    { stage: 'Lower', cue: 'Bend the elbows to lower the weight behind the head.', hold: 300, move: 1400,
      pose: { hip: [130, 170], torso: 2, arm: A(352, 205), leg: { t: [178, 207], bend: 'up', toe: [192, 212] } } },
  ],
};

// ── Pull ──────────────────────────────────────────────────────────────────
const latPulldown: TutorialAnimation = {
  id: 'lat-pulldown',
  props: [
    { kind: 'rect', x: 104, y: 170, w: 50, h: 8, tone: 'pad' },
    { kind: 'line', from: [128, 178], to: [128, G], tone: 'frame' },
    { kind: 'rect', x: 150, y: 150, w: 30, h: 8, tone: 'pad' },
    { kind: 'circle', c: [148, 14], r: 5, tone: 'frame' },
    { kind: 'cable', from: [148, 14], at: 'hand' },
    { kind: 'barbell', at: 'hand', offset: [0, 0] },
  ],
  frames: [
    { stage: 'Start', cue: 'Thighs under the pad, arms extended to the bar.', hold: 500, move: 1500,
      pose: { hip: [128, 164], torso: 354, arm: T(142, 52, 'back'), leg: { t: [176, 207], bend: 'up', toe: [190, 212] } } },
    { stage: 'Pull', cue: 'Drive elbows down toward the ribs; bar to the upper chest.', hold: 400, move: 1700,
      pose: { hip: [128, 164], torso: 346, arm: T(133, 102, 'back'), leg: { t: [176, 207], bend: 'up', toe: [190, 212] } } },
  ],
};

const assistedPullUp: TutorialAnimation = {
  id: 'assisted-pull-up',
  props: [{ kind: 'rect', x: 196, y: 10, w: 8, h: 204, tone: 'frame' }, { kind: 'line', from: [150, 30], to: [200, 30], tone: 'frame' }, { kind: 'kneePad' }],
  frames: [
    { stage: 'Hang', cue: 'Kneel on the pad, arms extended to the handles.', hold: 500, move: 1700,
      pose: { hip: [140, 145], torso: 356, arm: T(148, 31, 'back'), leg: { a: 180, b: 262, f: 262 } } },
    { stage: 'Pull', cue: 'Pull until the chin clears the handles.', hold: 400, move: 1800,
      pose: { hip: [140, 116], torso: 352, arm: T(148, 31, 'back'), leg: { a: 180, b: 262, f: 262 } } },
  ],
};

const seatedRow: TutorialAnimation = {
  id: 'seated-cable-row',
  props: [
    { kind: 'rect', x: 80, y: 188, w: 140, h: 8, tone: 'pad' },
    { kind: 'rect', x: 204, y: 170, w: 6, h: 30, tone: 'frame' },
    { kind: 'circle', c: [224, 180], r: 5, tone: 'frame' },
    { kind: 'cable', from: [224, 180], at: 'hand' },
    { kind: 'handle', at: 'hand' },
  ],
  frames: [
    { stage: 'Start', cue: 'Sit tall, arms extended, knees softly bent.', hold: 500, move: 1500,
      pose: { hip: [118, 182], torso: 8, arm: T(176, 150, 'down'), leg: { t: [196, 190], bend: 'up', f: 10 } } },
    { stage: 'Row', cue: 'Pull the handle to the lower ribs, elbows back.', hold: 400, move: 1600,
      pose: { hip: [118, 182], torso: 356, arm: T(134, 156, 'back'), leg: { t: [196, 190], bend: 'up', f: 10 } } },
  ],
};

const chestSupportedRow: TutorialAnimation = {
  id: 'chest-supported-row',
  props: [{ kind: 'line', from: [134, 176], to: [182, 142], tone: 'pad' }, { kind: 'line', from: [146, 168], to: [146, G], tone: 'frame' }, { kind: 'dumbbell', at: 'hand' }],
  frames: [
    { stage: 'Start', cue: 'Chest on the incline pad, dumbbells hanging straight down.', hold: 500, move: 1400,
      pose: { hip: [126, 166], torso: 55, head: 75, arm: T(172, 192, 'back'), leg: { t: [90, 207], bend: 'front', toe: [102, 213] } } },
    { stage: 'Row', cue: 'Row toward the hips; squeeze shoulder blades.', hold: 400, move: 1600,
      pose: { hip: [126, 166], torso: 55, head: 75, arm: T(156, 165, 'back'), leg: { t: [90, 207], bend: 'front', toe: [102, 213] } } },
  ],
};

const facePull: TutorialAnimation = {
  id: 'face-pull',
  props: [{ kind: 'rect', x: 238, y: 20, w: 8, h: 194, tone: 'frame' }, { kind: 'circle', c: [236, 72], r: 5, tone: 'frame' }, { kind: 'cable', from: [236, 72], at: 'hand' }],
  frames: [
    { stage: 'Start', cue: 'Arms extended toward the pulley at face height.', hold: 400, move: 1400,
      pose: { hip: [146, 122], torso: 356, head: 0, arm: T(200, 70, 'down'), leg: standLeg() } },
    { stage: 'Pull', cue: 'Pull the rope to the face, elbows high and wide.', hold: 500, move: 1500,
      pose: { hip: [146, 122], torso: 356, head: 0, arm: T(160, 58, 'back'), leg: standLeg() } },
  ],
};

// ── Arms ──────────────────────────────────────────────────────────────────
const curlFrames: Keyframe[] = [
  { stage: 'Start', cue: 'Arms extended, elbows close to the ribs.', hold: 400, move: 1300,
    pose: { hip: [148, 122], torso: 2, arm: A(178, 178), leg: standLeg() } },
  { stage: 'Curl', cue: 'Curl up without moving the elbows forward.', hold: 400, move: 1700,
    pose: { hip: [148, 122], torso: 2, arm: A(178, 22), leg: standLeg() } },
];
const dbCurl: TutorialAnimation = { id: 'db-curl', props: [{ kind: 'dumbbell', at: 'hand' }], frames: curlFrames };
const hammerCurl: TutorialAnimation = { id: 'hammer-curl', props: [{ kind: 'dumbbell', at: 'hand', vertical: true }], frames: curlFrames };
const cableCurl: TutorialAnimation = {
  id: 'cable-curl',
  props: [{ kind: 'rect', x: 222, y: 120, w: 8, h: 94, tone: 'frame' }, { kind: 'circle', c: [218, 206], r: 5, tone: 'frame' }, { kind: 'cable', from: [218, 206], at: 'hand' }, { kind: 'barbell', at: 'hand', offset: [0, 0] }],
  frames: curlFrames,
};

// ── Calves ────────────────────────────────────────────────────────────────
const standingCalf: TutorialAnimation = {
  id: 'standing-calf-raise',
  props: [{ kind: 'rect', x: 156, y: 200, w: 40, h: 14, tone: 'frame' }, { kind: 'shoulderPad' }],
  frames: [
    { stage: 'Stretch', cue: 'Balls of the feet on the edge, heels lowered.', hold: 500, move: 1100,
      pose: { hip: [154, 116], torso: 2, arm: A(165, 12), leg: { t: [157, 203], bend: 'front', toe: [171, 200] } } },
    { stage: 'Rise', cue: 'Rise as high as possible; pause at the top.', hold: 500, move: 1500,
      pose: { hip: [157, 100], torso: 2, arm: A(165, 12), leg: { t: [160, 187], bend: 'front', toe: [171, 200] } } },
  ],
};

const seatedCalf: TutorialAnimation = {
  id: 'seated-calf-raise',
  props: [{ kind: 'bench', x: 70, y: 168, w: 70, legs: true }, { kind: 'rect', x: 164, y: 204, w: 24, h: 10, tone: 'frame' }, { kind: 'roller', at: 'knee', side: -1 }],
  frames: [
    { stage: 'Stretch', cue: 'Pad on the lower thighs, heels lowered.', hold: 500, move: 1100,
      pose: { hip: [118, 162], torso: 4, arm: T(160, 152, 'down'), leg: { t: [163, 206], bend: 'up', toe: [176, 204] } } },
    { stage: 'Rise', cue: 'Raise the heels as high as possible.', hold: 500, move: 1400,
      pose: { hip: [118, 162], torso: 4, arm: T(160, 146, 'down'), leg: { t: [164, 196], bend: 'up', toe: [176, 204] } } },
  ],
};

// ── Core ──────────────────────────────────────────────────────────────────
const deadBugBase = { hip: [150, 204] as Vec, torso: 270, head: 270 };
const deadBug: TutorialAnimation = {
  id: 'dead-bug',
  props: [{ kind: 'rect', x: 20, y: 210, w: 230, h: 4, tone: 'pad' }],
  frames: [
    { stage: 'Start', cue: 'Arms to the ceiling, hips and knees at 90°, low back down.', hold: 500, move: 1400,
      pose: { ...deadBugBase, arm: A(2, 2), arm2: A(2, 2), leg: { a: 0, b: 90, f: 0 }, leg2: { a: 0, b: 90, f: 0 } } },
    { stage: 'Extend', cue: 'Slowly reach one arm back and the opposite leg out.', hold: 500, move: 1400,
      pose: { ...deadBugBase, arm: A(278, 278), arm2: A(2, 2), leg: { a: 0, b: 90, f: 0 }, leg2: { a: 76, b: 84, f: 10 } } },
    { stage: 'Return', cue: 'Return to the start without arching.', hold: 300, move: 1400,
      pose: { ...deadBugBase, arm: A(2, 2), arm2: A(2, 2), leg: { a: 0, b: 90, f: 0 }, leg2: { a: 0, b: 90, f: 0 } } },
    { stage: 'Switch', cue: 'Repeat with the other arm and leg.', hold: 500, move: 1400,
      pose: { ...deadBugBase, arm: A(2, 2), arm2: A(278, 278), leg: { a: 76, b: 84, f: 10 }, leg2: { a: 0, b: 90, f: 0 } } },
  ],
};

const birdDogBase = { hip: [134, 163] as Vec, torso: 78.7, head: 95 };
const birdDog: TutorialAnimation = {
  id: 'bird-dog',
  props: [{ kind: 'rect', x: 60, y: 210, w: 180, h: 4, tone: 'pad' }],
  frames: [
    { stage: 'Start', cue: 'Hands under shoulders, knees under hips, spine neutral.', hold: 500, move: 1400,
      pose: { ...birdDogBase, arm: A(180, 180), arm2: A(180, 180), leg: { a: 180, b: 264, f: 270 }, leg2: { a: 180, b: 264, f: 270 } } },
    { stage: 'Extend', cue: 'Reach one arm forward and the opposite leg back.', hold: 700, move: 1400,
      pose: { ...birdDogBase, arm: A(180, 180), arm2: A(82, 84), leg: { a: 268, b: 270, f: 300 }, leg2: { a: 180, b: 264, f: 270 } } },
    { stage: 'Return', cue: 'Return slowly, hips level.', hold: 300, move: 1400,
      pose: { ...birdDogBase, arm: A(180, 180), arm2: A(180, 180), leg: { a: 180, b: 264, f: 270 }, leg2: { a: 180, b: 264, f: 270 } } },
    { stage: 'Switch', cue: 'Repeat on the other side.', hold: 700, move: 1400,
      pose: { ...birdDogBase, arm: A(82, 84), arm2: A(180, 180), leg: { a: 180, b: 264, f: 270 }, leg2: { a: 268, b: 270, f: 300 } } },
  ],
};

// ── Mobility & cardio ─────────────────────────────────────────────────────
const hipFlexor: TutorialAnimation = {
  id: 'hip-flexor-stretch',
  props: [{ kind: 'rect', x: 100, y: 206, w: 40, h: 8, tone: 'pad' }],
  frames: [
    { stage: 'Setup', cue: 'Half-kneel, pad under the back knee, torso tall.', hold: 800, move: 1500,
      pose: { hip: [140, 168], torso: 0, arm: A(178, 178), leg: { t: [184, 209], bend: 'front' }, leg2: { a: 198, b: 268, f: 270 } } },
    { stage: 'Stretch', cue: 'Tuck the pelvis and shift forward gently; hold and breathe.', hold: 2500, move: 1500,
      pose: { hip: [150, 171], torso: 0, arm: A(178, 178), leg: { t: [184, 209], bend: 'front' }, leg2: { a: 214, b: 270, f: 270 } } },
  ],
};

const deck = (x: number) => 209 - (x - 150) * 0.087; // 5° treadmill incline
const walkPose = (front: number, back: number, frontFoot: number, armFront: number, hipY: number, swing: boolean, nearFront: boolean): PoseSpec => {
  const stance: LegLimb = { t: [front, deck(front) - 1], bend: 'front', f: frontFoot };
  const rear: LegLimb = swing ? { t: [back, deck(back) - 14], bend: 'front', f: 120 } : { t: [back, deck(back) - 9], bend: 'front', f: 150 };
  const armF: Limb = A(armFront, armFront - 20);
  const armB: Limb = A(360 - armFront + 2, 200);
  return { hip: [150, hipY], torso: 4, head: 2, arm: nearFront ? armB : armF, arm2: nearFront ? armF : armB, leg: nearFront ? stance : rear, leg2: nearFront ? rear : stance };
};
const inclineWalk: TutorialAnimation = {
  id: 'incline-walk',
  floor: { from: [60, deck(60) + 4], to: [250, deck(250) + 4] },
  props: [{ kind: 'line', from: [236, deck(236) + 4], to: [244, 80], tone: 'frame' }, { kind: 'rect', x: 230, y: 74, w: 30, h: 10, tone: 'frame' }],
  frames: [
    { stage: 'Heel contact', cue: 'Land softly on the heel of the front foot.', move: 450, pose: walkPose(172, 128, 82, 160, 123, false, true) },
    { stage: 'Mid-stance', cue: 'Body passes over the foot; the other leg swings through.', move: 450, pose: walkPose(152, 150, 100, 178, 120, true, true) },
    { stage: 'Opposite contact', cue: 'Opposite heel lands; arms swing naturally.', move: 450, pose: walkPose(172, 128, 82, 160, 123, false, false) },
    { stage: 'Mid-stance', cue: 'Upright posture, relaxed shoulders, hands off the rails.', move: 450, pose: walkPose(152, 150, 100, 178, 120, true, false) },
  ],
};

const CRANK: Vec = [180, 182];
const pedal = (deg: number): Vec => [CRANK[0] + 16 * Math.sin((deg * Math.PI) / 180), CRANK[1] - 16 * Math.cos((deg * Math.PI) / 180)];
const bikePose = (deg: number): PoseSpec => ({
  hip: [144, 124], torso: 26, head: 50,
  arm: T(196, 98, 'down'),
  leg: { t: pedal(deg), bend: 'front', f: 100 },
  leg2: { t: pedal(deg + 180), bend: 'front', f: 100 },
});
const bike: TutorialAnimation = {
  id: 'stationary-bike',
  props: [
    { kind: 'rect', x: 130, y: 130, w: 26, h: 6, tone: 'pad' },
    { kind: 'line', from: [144, 136], to: [CRANK[0], CRANK[1]], tone: 'frame' },
    { kind: 'line', from: [CRANK[0], CRANK[1]], to: [204, 104], tone: 'frame' },
    { kind: 'line', from: [196, 98], to: [208, 98], tone: 'frame' },
    { kind: 'circle', c: [222, 178], r: 22, tone: 'frame' },
    { kind: 'circle', c: CRANK, r: 16, tone: 'frame' },
    { kind: 'line', from: [120, G], to: [240, G], tone: 'frame' },
  ],
  frames: [0, 45, 90, 135, 180, 225, 270, 315].map((d, i) => ({
    stage: i === 0 ? 'Top of stroke' : i === 2 ? 'Push phase' : i === 4 ? 'Bottom (knee slightly bent)' : i === 6 ? 'Recovery' : 'Pedal stroke',
    cue: i === 4 ? 'At the bottom the knee stays slightly bent — check seat height.' : 'Smooth, even circles; relaxed upper body.',
    move: 220,
    pose: bikePose(d),
  })),
};

export const ANIMATIONS: TutorialAnimation[] = [
  gobletSquat, backSquat, splitSquat, legPress, legExtension,
  rdl, gluteBridge, hipThrust, lyingLegCurl, seatedLegCurl, cableKickback,
  pushUp, plank, benchPress, inclinePress, machineChestPress, dbShoulderPress, machineShoulderPress, benchDip, tricepsPushdown, overheadTriceps,
  latPulldown, assistedPullUp, seatedRow, chestSupportedRow, facePull,
  dbCurl, hammerCurl, cableCurl, standingCalf, seatedCalf,
  deadBug, birdDog, hipFlexor, inclineWalk, bike,
];

export const ANIMATION_MAP = new Map(ANIMATIONS.map((a) => [a.id, a]));
export const hasAnimation = (exerciseId: string) => ANIMATION_MAP.has(exerciseId);

/** Why an exercise has no side-view animation (shown honestly in the UI). */
export const NO_ANIMATION_REASON: Record<string, string> = {
  'lateral-raise': 'The arms move out to the sides (frontal plane), which a side view cannot show accurately.',
  'cable-fly': 'The arms sweep across the body (horizontal plane), which a side view would misrepresent.',
  'cable-pallof-press': 'The key challenge is resisting rotation, which is not visible from the side.',
  'cat-cow': 'This movement depends on spinal curvature, which the animation skeleton does not model.',
  'thoracic-rotation': 'This is a rotation of the upper back viewed from above, which a side view cannot show.',
  'one-arm-db-row': 'Animation coming in a future library update.',
};
