/**
 * Technique content for the tutorial instruction panel. Kept separate from
 * the exercise database so seeded/edited exercises stay lightweight.
 * Content is general coaching guidance, not individual medical advice.
 */
export interface Technique {
  setup: string[];
  equipmentSetup: string;
  breathing: string;
  mistakes: string[];
}

const BRACE = 'Breathe in and brace your midsection before the effort; breathe out as you finish the hardest part of the rep.';
const PRESS = 'Inhale as you lower the weight, exhale steadily as you press.';
const PULL = 'Exhale as you pull, inhale as you return under control.';
const HOLD = 'Breathe slowly and continuously — do not hold your breath.';
const EASY = 'Breathe naturally; you should be able to speak in short sentences.';

export const TECHNIQUE: Record<string, Technique> = {
  'machine-chest-press': {
    setup: ['Sit with your back flat against the pad.', 'Feet flat on the floor, hip-width apart.', 'Grip handles with wrists straight.'],
    equipmentSetup: 'Adjust seat height so handles align with mid-chest; choose a light pin load for the first set.',
    breathing: PRESS,
    mistakes: ['Shrugging shoulders toward ears.', 'Arching the lower back off the pad.', 'Letting the weight stack slam between reps.'],
  },
  'db-bench-press': {
    setup: ['Lie on a flat bench with eyes under where the dumbbells will be.', 'Feet planted, shoulder blades gently pulled together.', 'Start with dumbbells over the chest, arms extended.'],
    equipmentSetup: 'Choose dumbbells you can lower to your thighs safely at the end of the set.',
    breathing: PRESS,
    mistakes: ['Flaring elbows straight out to the sides.', 'Bouncing the dumbbells off the chest.', 'Lifting hips off the bench.'],
  },
  'incline-db-press': {
    setup: ['Set bench to about 30° and sit back with dumbbells on thighs.', 'Lie back and bring dumbbells to upper-chest level.', 'Keep shoulder blades set against the bench.'],
    equipmentSetup: 'Bench angle around 30°; steeper angles shift the work to the shoulders.',
    breathing: PRESS,
    mistakes: ['Using a very steep bench angle.', 'Pressing the dumbbells too far forward over the face.', 'Losing the shoulder-blade position at the top.'],
  },
  'push-up': {
    setup: ['Hands slightly wider than shoulders, fingers forward.', 'Step feet back so the body forms a straight line.', 'Squeeze glutes and brace your midsection.'],
    equipmentSetup: 'No equipment needed. Elevate your hands on a bench to make it easier.',
    breathing: 'Inhale as you lower, exhale as you push the floor away.',
    mistakes: ['Hips sagging or piking upward.', 'Elbows flared to 90°.', 'Only moving the head toward the floor (partial range).'],
  },
  'cable-fly': {
    setup: ['Set both pulleys around shoulder height.', 'Take a handle in each hand and step forward into a split stance.', 'Soft bend in the elbows, chest tall.'],
    equipmentSetup: 'Use a light load on both stacks; equal settings on each side.',
    breathing: 'Exhale as the handles come together, inhale as they open.',
    mistakes: ['Bending and straightening the elbows (turning it into a press).', 'Letting the cables pull the arms too far back.', 'Leaning heavily forward.'],
  },
  'lat-pulldown': {
    setup: ['Sit facing the machine with thighs secured under the pad.', 'Grip slightly wider than shoulders.', 'Lean back very slightly with chest up.'],
    equipmentSetup: 'Adjust the thigh pad so you are held in place; attach a straight or wide bar.',
    breathing: PULL,
    mistakes: ['Pulling the bar behind the neck.', 'Swinging the torso back to move the weight.', 'Letting the shoulders shrug up at the top.'],
  },
  'seated-cable-row': {
    setup: ['Sit tall with feet on the foot plates, knees softly bent.', 'Hold the handle with arms extended.', 'Ribs down, chest up.'],
    equipmentSetup: 'Attach a close-grip (V) handle to the low pulley.',
    breathing: PULL,
    mistakes: ['Rounding the lower back to reach forward.', 'Rocking the torso back and forth.', 'Pulling with the arms only — think "elbows back".'],
  },
  'chest-supported-row': {
    setup: ['Set an incline bench to about 30–45°.', 'Lie face down with your chest on the pad and feet on the floor.', 'Let dumbbells hang straight down.'],
    equipmentSetup: 'Incline bench at 30–45°; pick moderate dumbbells.',
    breathing: PULL,
    mistakes: ['Lifting the chest off the pad.', 'Shrugging instead of rowing.', 'Dropping the weights quickly on the way down.'],
  },
  'one-arm-db-row': {
    setup: ['Place one knee and the same-side hand on a flat bench.', 'Other foot on the floor, back flat and parallel to the floor.', 'Dumbbell hangs below the shoulder.'],
    equipmentSetup: 'Flat bench and one dumbbell.',
    breathing: PULL,
    mistakes: ['Twisting the torso to lift the weight.', 'Rounding the back.', 'Pulling toward the chest instead of the hip.'],
  },
  'assisted-pull-up': {
    setup: ['Select the assistance weight.', 'Step onto the platform and kneel or stand on the pad.', 'Grip handles slightly wider than shoulders.'],
    equipmentSetup: 'More counterweight means more help — start with plenty.',
    breathing: PULL,
    mistakes: ['Kicking the legs to swing up.', 'Stopping short of a full hang.', 'Dropping quickly instead of lowering under control.'],
  },
  'db-shoulder-press': {
    setup: ['Set a bench upright and sit with back supported.', 'Bring dumbbells to shoulder height, palms forward.', 'Feet planted, ribs down.'],
    equipmentSetup: 'Upright bench (around 80–90°) and a pair of light-to-moderate dumbbells.',
    breathing: PRESS,
    mistakes: ['Arching the lower back to press.', 'Pressing the dumbbells far behind the head.', 'Bouncing out of the bottom.'],
  },
  'machine-shoulder-press': {
    setup: ['Sit with back against the pad.', 'Handles should start at shoulder height.', 'Grip with straight wrists.'],
    equipmentSetup: 'Adjust the seat so handles line up with your shoulders.',
    breathing: PRESS,
    mistakes: ['Lifting the hips off the seat.', 'Locking out aggressively at the top.', 'Shrugging the shoulders.'],
  },
  'lateral-raise': {
    setup: ['Stand tall with light dumbbells at your sides.', 'Soft bend in the elbows.', 'Slight forward lean from the hips.'],
    equipmentSetup: 'Choose light dumbbells — this is a small muscle.',
    breathing: 'Exhale as you raise, inhale as you lower.',
    mistakes: ['Swinging the body to lift the weight.', 'Raising above shoulder height with shrugged shoulders.', 'Using weights that are too heavy.'],
  },
  'face-pull': {
    setup: ['Set a rope attachment around upper-chest to face height.', 'Grip the rope with thumbs toward you.', 'Step back until arms are extended and the stack lifts slightly.'],
    equipmentSetup: 'Rope attachment on an adjustable cable; light load.',
    breathing: PULL,
    mistakes: ['Pulling the rope to the chest with low elbows.', 'Leaning back to use body weight.', 'Rushing the return.'],
  },
  'db-curl': {
    setup: ['Stand tall with dumbbells at your sides, palms forward.', 'Elbows close to the ribs.', 'Shoulders relaxed.'],
    equipmentSetup: 'A pair of light-to-moderate dumbbells.',
    breathing: 'Exhale as you curl up, inhale as you lower.',
    mistakes: ['Swinging the torso.', 'Letting the elbows drift forward.', 'Cutting the lowering phase short.'],
  },
  'hammer-curl': {
    setup: ['Stand tall with dumbbells at your sides, palms facing each other.', 'Elbows close to the ribs.', 'Shoulders relaxed.'],
    equipmentSetup: 'A pair of light-to-moderate dumbbells.',
    breathing: 'Exhale as you curl up, inhale as you lower.',
    mistakes: ['Rotating the wrists during the curl.', 'Swinging the dumbbells.', 'Elbows moving forward.'],
  },
  'cable-curl': {
    setup: ['Attach a straight bar to a low pulley.', 'Stand close with an underhand grip.', 'Elbows at your sides.'],
    equipmentSetup: 'Low pulley with a straight or EZ bar.',
    breathing: 'Exhale as you curl, inhale as you lower.',
    mistakes: ['Standing too far away from the pulley.', 'Leaning back.', 'Elbows drifting forward.'],
  },
  'triceps-pushdown': {
    setup: ['Attach a rope or bar to a high pulley.', 'Stand close with a slight forward lean.', 'Pin elbows to your sides at about 90°.'],
    equipmentSetup: 'High pulley with rope or straight bar; light-to-moderate load.',
    breathing: 'Exhale as you push down, inhale as you return.',
    mistakes: ['Elbows drifting forward and back.', 'Leaning over the bar to push with body weight.', 'Letting the hands rise above chest height.'],
  },
  'overhead-triceps-ext': {
    setup: ['Sit upright on a bench with back support.', 'Hold one dumbbell overhead with both hands.', 'Keep elbows pointing forward.'],
    equipmentSetup: 'Upright bench and one light dumbbell.',
    breathing: 'Inhale as you lower behind the head, exhale as you extend.',
    mistakes: ['Elbows flaring wide.', 'Arching the lower back.', 'Using a weight too heavy for the stretch position.'],
  },
  'bench-dip': {
    setup: ['Sit on the edge of a bench, hands beside your hips.', 'Walk feet forward, knees bent.', 'Slide hips just off the bench.'],
    equipmentSetup: 'A stable flat bench.',
    breathing: 'Inhale as you lower, exhale as you press up.',
    mistakes: ['Lowering too deep.', 'Shoulders rolling forward.', 'Hips drifting far from the bench.'],
  },
  'goblet-squat': {
    setup: ['Hold one dumbbell vertically against your chest, elbows down.', 'Feet shoulder-width, toes turned out slightly.', 'Chest tall, eyes forward.'],
    equipmentSetup: 'One dumbbell or kettlebell held at the chest.',
    breathing: BRACE,
    mistakes: ['Knees collapsing inward.', 'Heels lifting off the floor.', 'Chest dropping and the back rounding at the bottom.'],
  },
  'leg-press': {
    setup: ['Sit with your back and hips flat on the pad.', 'Feet shoulder-width in the middle of the platform.', 'Hold the side handles.'],
    equipmentSetup: 'Set the safety stops; start with a light load.',
    breathing: BRACE,
    mistakes: ['Hips curling off the seat at the bottom.', 'Locking the knees hard at the top.', 'Knees caving inward.'],
  },
  'leg-extension': {
    setup: ['Sit with knees aligned to the machine pivot.', 'Ankle pad sits just above the front of the ankles.', 'Hold the handles.'],
    equipmentSetup: 'Adjust back rest and ankle pad to your leg length.',
    breathing: 'Exhale as you extend, inhale as you lower.',
    mistakes: ['Kicking the weight up with momentum.', 'Lifting the hips off the seat.', 'Dropping the weight quickly.'],
  },
  'barbell-back-squat': {
    setup: ['Set the bar in a rack at upper-chest height and safety pins just below your bottom position.', 'Place the bar on the upper back, not the neck.', 'Step back, feet shoulder-width.'],
    equipmentSetup: 'Squat rack with safety pins set; learn with an empty bar.',
    breathing: BRACE,
    mistakes: ['Squatting without safety pins.', 'Knees caving inward.', 'Losing the brace and rounding at the bottom.'],
  },
  'split-squat': {
    setup: ['Stand in a long staggered stance, feet hip-width apart side to side.', 'Hold dumbbells at your sides.', 'Torso tall.'],
    equipmentSetup: 'A pair of dumbbells (optional); hold a rack for balance if needed.',
    breathing: BRACE,
    mistakes: ['Stance too narrow (tightrope).', 'Front knee collapsing inward.', 'Pushing off the back foot instead of the front.'],
  },
  'db-rdl': {
    setup: ['Stand hip-width with dumbbells in front of the thighs.', 'Soft bend in the knees.', 'Shoulders back, spine long.'],
    equipmentSetup: 'A pair of moderate dumbbells.',
    breathing: BRACE,
    mistakes: ['Rounding the back to reach lower.', 'Squatting the movement (too much knee bend).', 'Letting the dumbbells drift away from the legs.'],
  },
  'seated-leg-curl': {
    setup: ['Sit with knees aligned with the pivot.', 'Lower leg pad above the heels; thigh pad snug.', 'Hold the handles.'],
    equipmentSetup: 'Adjust back rest, thigh pad and ankle pad to your legs.',
    breathing: 'Exhale as you curl, inhale as you return.',
    mistakes: ['Thigh pad too loose (hips lift).', 'Bouncing at the end range.', 'Partial range of motion.'],
  },
  'lying-leg-curl': {
    setup: ['Lie face down with knees just off the bench edge.', 'Pad sits above the heels.', 'Hold the handles.'],
    equipmentSetup: 'Adjust the ankle pad for your leg length.',
    breathing: 'Exhale as you curl, inhale as you lower.',
    mistakes: ['Hips lifting off the bench.', 'Swinging the weight.', 'Dropping quickly.'],
  },
  'hip-thrust': {
    setup: ['Sit with upper back (below shoulder blades) against a bench.', 'Roll a padded bar over your hips.', 'Feet flat, about hip-width.'],
    equipmentSetup: 'Stable bench, barbell with a bar pad; start light.',
    breathing: BRACE,
    mistakes: ['Over-arching the lower back at the top.', 'Feet too far forward or too close.', 'Pushing through the toes.'],
  },
  'glute-bridge': {
    setup: ['Lie on your back, knees bent, feet flat hip-width.', 'Arms by your sides.', 'Ribs down.'],
    equipmentSetup: 'An exercise mat.',
    breathing: 'Exhale as you lift, inhale as you lower.',
    mistakes: ['Arching the back instead of extending the hips.', 'Pushing through the toes.', 'Rushing the top position.'],
  },
  'cable-kickback': {
    setup: ['Attach an ankle cuff to a low pulley.', 'Face the machine and hold the frame.', 'Slight forward lean, core braced.'],
    equipmentSetup: 'Ankle cuff on a low pulley; light load.',
    breathing: 'Exhale as you kick back, inhale as you return.',
    mistakes: ['Arching the lower back.', 'Swinging the leg.', 'Rotating the hips open.'],
  },
  'standing-calf-raise': {
    setup: ['Place the balls of your feet on the platform edge.', 'Shoulders under the pads, knees straight but not locked.', 'Heels below platform level.'],
    equipmentSetup: 'Adjust shoulder pads so you start with a slight stretch.',
    breathing: 'Exhale as you rise, inhale as you lower.',
    mistakes: ['Bouncing at the bottom.', 'Bending the knees to help.', 'Very short range of motion.'],
  },
  'seated-calf-raise': {
    setup: ['Sit with the pad resting on your lower thighs.', 'Balls of feet on the platform.', 'Release the safety lever.'],
    equipmentSetup: 'Adjust the knee pad so it is snug on your thighs.',
    breathing: 'Exhale as you rise, inhale as you lower.',
    mistakes: ['Bouncing.', 'Partial range of motion.', 'Forgetting to re-engage the safety lever.'],
  },
  plank: {
    setup: ['Forearms on the floor, elbows under shoulders.', 'Step feet back, hip-width.', 'Squeeze glutes and brace.'],
    equipmentSetup: 'An exercise mat.',
    breathing: HOLD,
    mistakes: ['Hips sagging.', 'Hips piked high.', 'Holding the breath.'],
  },
  'dead-bug': {
    setup: ['Lie on your back, arms pointing to the ceiling.', 'Lift legs with hips and knees at 90°.', 'Press the lower back gently into the floor.'],
    equipmentSetup: 'An exercise mat.',
    breathing: 'Exhale slowly as you extend the arm and leg, inhale as you return.',
    mistakes: ['Lower back arching off the floor.', 'Moving too fast.', 'Holding the breath.'],
  },
  'cable-pallof-press': {
    setup: ['Set a handle at chest height and stand side-on to the cable.', 'Hold the handle at your chest with both hands.', 'Feet shoulder-width, knees soft.'],
    equipmentSetup: 'D-handle on a cable at chest height; light load.',
    breathing: 'Exhale as you press out, inhale as you bring it back.',
    mistakes: ['Letting the torso rotate toward the cable.', 'Standing too close (no tension).', 'Shrugging.'],
  },
  'bird-dog': {
    setup: ['Hands under shoulders, knees under hips.', 'Spine neutral, eyes down.', 'Brace lightly.'],
    equipmentSetup: 'An exercise mat.',
    breathing: 'Exhale as you extend, inhale as you return.',
    mistakes: ['Hips rotating open.', 'Arching the lower back.', 'Rushing between sides.'],
  },
  'incline-walk': {
    setup: ['Clip the safety key to your clothing.', 'Start at an easy pace with no incline.', 'Gradually raise the incline.'],
    equipmentSetup: 'Treadmill with safety clip; incline 3–8% for most beginners.',
    breathing: EASY,
    mistakes: ['Holding the handrails tightly.', 'Increasing incline too quickly.', 'Overstriding.'],
  },
  'stationary-bike': {
    setup: ['Adjust the seat to about hip height.', 'At the bottom of the pedal stroke the knee is slightly bent.', 'Relax the shoulders.'],
    equipmentSetup: 'Seat height and handlebar distance adjusted; low resistance to start.',
    breathing: EASY,
    mistakes: ['Seat too low (excessive knee bend).', 'Gripping the handlebars hard.', 'Resistance so high that cadence drops sharply.'],
  },
  'hip-flexor-stretch': {
    setup: ['Kneel on one knee with a pad beneath it.', 'Other foot flat in front.', 'Tall torso.'],
    equipmentSetup: 'A mat or folded pad under the knee.',
    breathing: 'Slow, relaxed breaths; exhale as you ease into the stretch.',
    mistakes: ['Arching the lower back instead of tucking the pelvis.', 'Forcing the stretch.', 'Leaning the torso forward.'],
  },
  'cat-cow': {
    setup: ['Hands under shoulders, knees under hips.', 'Start with a neutral spine.'],
    equipmentSetup: 'An exercise mat.',
    breathing: 'Inhale into the "cow" (belly drops), exhale into the "cat" (back rounds).',
    mistakes: ['Moving only the neck.', 'Rushing the movement.', 'Forcing end range.'],
  },
  'thoracic-rotation': {
    setup: ['Lie on your side with knees bent and stacked.', 'Arms extended together in front.', 'Head supported.'],
    equipmentSetup: 'An exercise mat; a small cushion under the head.',
    breathing: 'Exhale as you rotate open, inhale as you return.',
    mistakes: ['Knees separating.', 'Forcing the arm to the floor.', 'Holding the breath.'],
  },
};

export const DEFAULT_TECHNIQUE: Technique = {
  setup: ['Set up in a stable, balanced position.'],
  equipmentSetup: 'Adjust any equipment to fit your body before starting.',
  breathing: 'Breathe steadily; exhale during the effort.',
  mistakes: ['Using momentum instead of control.', 'Sacrificing range of motion for load.'],
};

export const techniqueFor = (id: string): Technique => TECHNIQUE[id] ?? DEFAULT_TECHNIQUE;
