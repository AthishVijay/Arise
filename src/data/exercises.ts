import type { Exercise } from '../types';

type Def = Omit<Exercise, 'tutorialRef' | 'tracksWeight'> & { tracksWeight?: boolean };

const def = (e: Def): Exercise => ({
  tracksWeight: e.type !== 'cardio' && e.type !== 'mobility' && !e.equipment.every((q) => q === 'bodyweight' || q === 'mat'),
  ...e,
  tutorialRef: `tutorial/${e.id}`,
});

/**
 * Seed exercise database. Beginner prescriptions use conservative volume
 * (2–3 working sets, moderate rep ranges, generous rest).
 */
export const EXERCISES: Exercise[] = [
  // ── Chest ───────────────────────────────────────────────────────────────
  def({
    id: 'machine-chest-press', name: 'Machine Chest Press', primaryMuscle: 'chest', muscles: ['chest', 'triceps', 'shoulders'],
    equipment: ['machine'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '10–12', restSeconds: 90,
    instructions: ['Adjust the seat so handles line up with mid-chest.', 'Press handles forward until arms are nearly straight.', 'Pause briefly, then return slowly over 2–3 seconds.', 'Keep shoulder blades pulled back against the pad.'],
    safety: ['Do not lock elbows aggressively.', 'Keep feet flat and lower back against the pad.', 'Choose a load you can control for every rep.'],
  }),
  def({
    id: 'db-bench-press', name: 'Dumbbell Bench Press', primaryMuscle: 'chest', muscles: ['chest', 'triceps', 'shoulders'],
    equipment: ['dumbbell', 'bench'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '8–12', restSeconds: 90,
    instructions: ['Sit on the bench with dumbbells on your thighs, then lie back as you bring them to chest level.', 'Press up until arms are extended above the chest.', 'Lower under control until elbows are slightly below the bench line.', 'Keep wrists stacked over elbows.'],
    safety: ['Use a weight you can safely lower to your thighs at the end.', 'Avoid flaring elbows to 90°; keep them around 45–60°.'],
  }),
  def({
    id: 'incline-db-press', name: 'Incline Dumbbell Press', primaryMuscle: 'chest', muscles: ['chest', 'shoulders', 'triceps'],
    equipment: ['dumbbell', 'bench'], difficulty: 'intermediate', type: 'compound', sets: 3, reps: '8–10', restSeconds: 90,
    instructions: ['Set the bench to 30°.', 'Press dumbbells up over the upper chest.', 'Lower slowly to upper-chest level.', 'Exhale as you press.'],
    safety: ['Higher bench angles shift stress to shoulders — stay around 30°.', 'Stop if you feel pinching in the front of the shoulder.'],
  }),
  def({
    id: 'push-up', name: 'Push-Up', primaryMuscle: 'chest', muscles: ['chest', 'triceps', 'shoulders', 'core'],
    equipment: ['bodyweight'], difficulty: 'beginner', type: 'compound', sets: 2, reps: '6–12', restSeconds: 60,
    instructions: ['Hands slightly wider than shoulders, body in a straight line.', 'Lower chest toward the floor, elbows at ~45°.', 'Push back up while keeping hips level.', 'Elevate hands on a bench to make it easier.'],
    safety: ['Do not let hips sag.', 'Regress to incline push-ups if form breaks down.'],
  }),
  def({
    id: 'cable-fly', name: 'Cable Chest Fly', primaryMuscle: 'chest', muscles: ['chest'],
    equipment: ['cable'], difficulty: 'intermediate', type: 'isolation', sets: 2, reps: '12–15', restSeconds: 60,
    instructions: ['Set pulleys at shoulder height and step forward into a split stance.', 'With a soft bend in the elbows, bring handles together in front of the chest.', 'Return slowly until you feel a light chest stretch.'],
    safety: ['Keep the elbow angle fixed.', 'Avoid over-stretching at the back of the movement.'],
  }),

  // ── Back ────────────────────────────────────────────────────────────────
  def({
    id: 'lat-pulldown', name: 'Lat Pulldown', primaryMuscle: 'back', muscles: ['back', 'biceps'],
    equipment: ['cable', 'machine'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '10–12', restSeconds: 90,
    instructions: ['Grip the bar slightly wider than shoulders and secure thighs under the pad.', 'Lean back slightly and pull the bar to your upper chest.', 'Drive elbows down toward your ribs.', 'Return slowly to full arm extension.'],
    safety: ['Never pull the bar behind your neck.', 'Avoid swinging the torso to move the weight.'],
  }),
  def({
    id: 'seated-cable-row', name: 'Seated Cable Row', primaryMuscle: 'back', muscles: ['back', 'biceps'],
    equipment: ['cable'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '10–12', restSeconds: 90,
    instructions: ['Sit tall with feet on the platform and knees slightly bent.', 'Pull the handle to your lower ribs, squeezing shoulder blades together.', 'Return under control without rounding your back.'],
    safety: ['Keep your spine neutral throughout.', 'Do not rock back and forth for momentum.'],
  }),
  def({
    id: 'chest-supported-row', name: 'Chest-Supported Dumbbell Row', primaryMuscle: 'back', muscles: ['back', 'biceps', 'shoulders'],
    equipment: ['dumbbell', 'bench'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '10–12', restSeconds: 90,
    instructions: ['Lie face down on an incline bench with dumbbells hanging.', 'Row dumbbells toward your hips.', 'Pause, then lower slowly.'],
    safety: ['Keep your chest on the pad.', 'Avoid shrugging shoulders toward ears.'],
  }),
  def({
    id: 'one-arm-db-row', name: 'One-Arm Dumbbell Row', primaryMuscle: 'back', muscles: ['back', 'biceps'],
    equipment: ['dumbbell', 'bench'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '10–12', restSeconds: 75,
    instructions: ['Place one knee and hand on a bench, back flat.', 'Row the dumbbell toward your hip.', 'Lower to full extension with control.'],
    safety: ['Keep your back flat; avoid twisting.', 'Use a weight that allows a pause at the top.'],
  }),
  def({
    id: 'assisted-pull-up', name: 'Assisted Pull-Up', primaryMuscle: 'back', muscles: ['back', 'biceps', 'core'],
    equipment: ['machine'], difficulty: 'intermediate', type: 'compound', sets: 3, reps: '6–10', restSeconds: 120,
    instructions: ['Kneel on the assistance pad and grip the handles.', 'Pull until your chin passes the handles.', 'Lower slowly to a full hang.'],
    safety: ['More counterweight = more assistance.', 'Step off carefully at the end of the set.'],
    tracksWeight: true,
  }),

  // ── Shoulders ───────────────────────────────────────────────────────────
  def({
    id: 'db-shoulder-press', name: 'Seated Dumbbell Shoulder Press', primaryMuscle: 'shoulders', muscles: ['shoulders', 'triceps'],
    equipment: ['dumbbell', 'bench'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '8–12', restSeconds: 90,
    instructions: ['Set the bench upright and hold dumbbells at shoulder height.', 'Press overhead until arms are nearly straight.', 'Lower to ear level with control.'],
    safety: ['Avoid arching the lower back.', 'Keep the dumbbells slightly in front of your head.'],
  }),
  def({
    id: 'machine-shoulder-press', name: 'Machine Shoulder Press', primaryMuscle: 'shoulders', muscles: ['shoulders', 'triceps'],
    equipment: ['machine'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '10–12', restSeconds: 90,
    instructions: ['Adjust seat so handles are at shoulder height.', 'Press up smoothly.', 'Lower under control.'],
    safety: ['Keep your back against the pad.', 'Do not shrug at the top.'],
  }),
  def({
    id: 'lateral-raise', name: 'Dumbbell Lateral Raise', primaryMuscle: 'shoulders', muscles: ['shoulders'],
    equipment: ['dumbbell'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '12–15', restSeconds: 60,
    instructions: ['Stand tall with light dumbbells at your sides.', 'Raise arms out to the side to shoulder height with a soft elbow bend.', 'Lower slowly.'],
    safety: ['Use light weights — this muscle is small.', 'Do not swing the body.'],
  }),
  def({
    id: 'face-pull', name: 'Cable Face Pull', primaryMuscle: 'shoulders', muscles: ['shoulders', 'back'],
    equipment: ['cable'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '12–15', restSeconds: 60,
    instructions: ['Set a rope at upper-chest height.', 'Pull the rope toward your face, splitting the ends apart.', 'Finish with elbows high and hands beside your ears.'],
    safety: ['Keep the movement slow and controlled.', 'Great for shoulder health — prioritise form over load.'],
  }),

  // ── Biceps ──────────────────────────────────────────────────────────────
  def({
    id: 'db-curl', name: 'Dumbbell Biceps Curl', primaryMuscle: 'biceps', muscles: ['biceps'],
    equipment: ['dumbbell'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '10–12', restSeconds: 60,
    instructions: ['Stand with dumbbells at your sides, palms forward.', 'Curl up while keeping elbows by your sides.', 'Lower slowly to full extension.'],
    safety: ['Do not swing your back.', 'Keep wrists neutral.'],
  }),
  def({
    id: 'hammer-curl', name: 'Hammer Curl', primaryMuscle: 'biceps', muscles: ['biceps'],
    equipment: ['dumbbell'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '10–12', restSeconds: 60,
    instructions: ['Hold dumbbells with palms facing each other.', 'Curl up without rotating the wrists.', 'Lower with control.'],
    safety: ['Keep elbows stationary.'],
  }),
  def({
    id: 'cable-curl', name: 'Cable Curl', primaryMuscle: 'biceps', muscles: ['biceps'],
    equipment: ['cable'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '12–15', restSeconds: 60,
    instructions: ['Attach a straight bar to a low pulley.', 'Curl the bar up to chest level.', 'Lower slowly.'],
    safety: ['Stand close enough that the cable stays vertical.'],
  }),

  // ── Triceps ─────────────────────────────────────────────────────────────
  def({
    id: 'triceps-pushdown', name: 'Cable Triceps Pushdown', primaryMuscle: 'triceps', muscles: ['triceps'],
    equipment: ['cable'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '10–12', restSeconds: 60,
    instructions: ['Grip a rope or bar on a high pulley.', 'Pin elbows to your sides and push down until arms are straight.', 'Return slowly to about 90°.'],
    safety: ['Keep elbows from drifting forward.', 'Avoid leaning over the weight.'],
  }),
  def({
    id: 'overhead-triceps-ext', name: 'Overhead Dumbbell Triceps Extension', primaryMuscle: 'triceps', muscles: ['triceps'],
    equipment: ['dumbbell', 'bench'], difficulty: 'intermediate', type: 'isolation', sets: 2, reps: '10–12', restSeconds: 60,
    instructions: ['Sit upright holding one dumbbell overhead with both hands.', 'Lower it behind your head by bending the elbows.', 'Extend back to the top.'],
    safety: ['Start light; the stretch position is demanding on elbows.', 'Keep ribs down to avoid arching.'],
  }),
  def({
    id: 'bench-dip', name: 'Bench Dip', primaryMuscle: 'triceps', muscles: ['triceps', 'chest', 'shoulders'],
    equipment: ['bench', 'bodyweight'], difficulty: 'intermediate', type: 'compound', sets: 2, reps: '8–12', restSeconds: 60,
    instructions: ['Place hands on a bench behind you, legs bent.', 'Lower until elbows reach about 90°.', 'Press back up.'],
    safety: ['Avoid going too deep — it stresses the shoulders.', 'Skip if you have shoulder discomfort.'],
    tracksWeight: false,
  }),

  // ── Quadriceps ──────────────────────────────────────────────────────────
  def({
    id: 'goblet-squat', name: 'Goblet Squat', primaryMuscle: 'quadriceps', muscles: ['quadriceps', 'glutes', 'core'],
    equipment: ['dumbbell', 'kettlebell'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '8–12', restSeconds: 90,
    instructions: ['Hold a dumbbell vertically at your chest.', 'Sit down between your heels, keeping chest up.', 'Drive through the whole foot to stand.'],
    safety: ['Knees track in line with toes.', 'Only squat as deep as you can with a neutral spine.'],
  }),
  def({
    id: 'leg-press', name: 'Leg Press', primaryMuscle: 'quadriceps', muscles: ['quadriceps', 'glutes', 'hamstrings'],
    equipment: ['machine'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '10–12', restSeconds: 120,
    instructions: ['Place feet shoulder-width on the platform.', 'Release the safety and lower until knees reach ~90°.', 'Press back up without locking knees.'],
    safety: ['Keep your lower back on the pad — do not let hips curl up.', 'Always re-engage the safety stops.'],
  }),
  def({
    id: 'leg-extension', name: 'Leg Extension', primaryMuscle: 'quadriceps', muscles: ['quadriceps'],
    equipment: ['machine'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '12–15', restSeconds: 60,
    instructions: ['Align knees with the machine pivot.', 'Extend legs until straight.', 'Lower slowly.'],
    safety: ['Use moderate loads.', 'Stop if you feel knee pain.'],
  }),
  def({
    id: 'barbell-back-squat', name: 'Barbell Back Squat', primaryMuscle: 'quadriceps', muscles: ['quadriceps', 'glutes', 'hamstrings', 'core'],
    equipment: ['barbell'], difficulty: 'intermediate', type: 'compound', sets: 3, reps: '6–8', restSeconds: 150,
    instructions: ['Set the bar on the upper back in a squat rack.', 'Brace, then sit down and back.', 'Drive up through mid-foot.'],
    safety: ['Always use safety pins set just below your bottom position.', 'Learn with an empty bar first.'],
  }),
  def({
    id: 'split-squat', name: 'Dumbbell Split Squat', primaryMuscle: 'quadriceps', muscles: ['quadriceps', 'glutes'],
    equipment: ['dumbbell'], difficulty: 'beginner', type: 'compound', sets: 2, reps: '8–10 / leg', restSeconds: 75,
    instructions: ['Take a long staggered stance.', 'Lower straight down until the back knee is near the floor.', 'Push through the front foot to rise.'],
    safety: ['Hold a support for balance if needed.', 'Keep the front knee in line with the toes.'],
  }),

  // ── Hamstrings ──────────────────────────────────────────────────────────
  def({
    id: 'db-rdl', name: 'Dumbbell Romanian Deadlift', primaryMuscle: 'hamstrings', muscles: ['hamstrings', 'glutes', 'back'],
    equipment: ['dumbbell'], difficulty: 'beginner', type: 'compound', sets: 3, reps: '8–10', restSeconds: 90,
    instructions: ['Stand holding dumbbells in front of your thighs.', 'Push hips back, sliding weights down your legs.', 'Stop when you feel a hamstring stretch, then stand by driving hips forward.'],
    safety: ['Keep your back flat — never round to reach lower.', 'Keep the weights close to your legs.'],
  }),
  def({
    id: 'seated-leg-curl', name: 'Seated Leg Curl', primaryMuscle: 'hamstrings', muscles: ['hamstrings'],
    equipment: ['machine'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '10–12', restSeconds: 60,
    instructions: ['Adjust so knees align with the pivot and the pad is above your ankles.', 'Curl the pad down and back.', 'Return slowly.'],
    safety: ['Keep hips seated.', 'Avoid jerky movements.'],
  }),
  def({
    id: 'lying-leg-curl', name: 'Lying Leg Curl', primaryMuscle: 'hamstrings', muscles: ['hamstrings'],
    equipment: ['machine'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '10–12', restSeconds: 60,
    instructions: ['Lie face down with the pad above your heels.', 'Curl heels toward your glutes.', 'Lower slowly.'],
    safety: ['Keep hips pressed into the bench.'],
  }),

  // ── Glutes ──────────────────────────────────────────────────────────────
  def({
    id: 'hip-thrust', name: 'Barbell Hip Thrust', primaryMuscle: 'glutes', muscles: ['glutes', 'hamstrings'],
    equipment: ['barbell', 'bench'], difficulty: 'intermediate', type: 'compound', sets: 3, reps: '8–12', restSeconds: 90,
    instructions: ['Sit with upper back against a bench and a padded bar over your hips.', 'Drive through heels to lift hips until your torso is level.', 'Squeeze glutes at the top, then lower.'],
    safety: ['Use a bar pad.', 'Keep chin tucked; avoid over-arching the lower back.'],
  }),
  def({
    id: 'glute-bridge', name: 'Glute Bridge', primaryMuscle: 'glutes', muscles: ['glutes', 'hamstrings', 'core'],
    equipment: ['mat', 'bodyweight'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '12–15', restSeconds: 45,
    instructions: ['Lie on your back, knees bent, feet flat.', 'Lift hips until body forms a line from knees to shoulders.', 'Pause and lower.'],
    safety: ['Drive through heels, not toes.'],
  }),
  def({
    id: 'cable-kickback', name: 'Cable Glute Kickback', primaryMuscle: 'glutes', muscles: ['glutes'],
    equipment: ['cable'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '12–15 / leg', restSeconds: 45,
    instructions: ['Attach an ankle strap to a low pulley.', 'Kick the leg straight back while bracing your core.', 'Return slowly.'],
    safety: ['Avoid arching the lower back.'],
  }),

  // ── Calves ──────────────────────────────────────────────────────────────
  def({
    id: 'standing-calf-raise', name: 'Standing Calf Raise', primaryMuscle: 'calves', muscles: ['calves'],
    equipment: ['machine'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '12–15', restSeconds: 45,
    instructions: ['Stand with balls of feet on the platform.', 'Rise as high as possible.', 'Lower slowly into a full stretch.'],
    safety: ['Pause at the bottom to avoid bouncing.'],
  }),
  def({
    id: 'seated-calf-raise', name: 'Seated Calf Raise', primaryMuscle: 'calves', muscles: ['calves'],
    equipment: ['machine'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '12–15', restSeconds: 45,
    instructions: ['Sit with the pad over your lower thighs.', 'Raise heels as high as possible.', 'Lower slowly.'],
    safety: ['Control the bottom position.'],
  }),

  // ── Core ────────────────────────────────────────────────────────────────
  def({
    id: 'plank', name: 'Forearm Plank', primaryMuscle: 'core', muscles: ['core', 'shoulders'],
    equipment: ['mat', 'bodyweight'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '20–40 s', restSeconds: 45,
    instructions: ['Forearms on the floor, elbows under shoulders.', 'Hold a straight line from head to heels.', 'Breathe steadily.'],
    safety: ['Stop when your hips start to sag.'],
  }),
  def({
    id: 'dead-bug', name: 'Dead Bug', primaryMuscle: 'core', muscles: ['core'],
    equipment: ['mat', 'bodyweight'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '8 / side', restSeconds: 45,
    instructions: ['Lie on your back, arms up and knees at 90°.', 'Slowly extend the opposite arm and leg.', 'Return and switch sides.'],
    safety: ['Keep the lower back pressed into the floor.'],
  }),
  def({
    id: 'cable-pallof-press', name: 'Pallof Press', primaryMuscle: 'core', muscles: ['core'],
    equipment: ['cable'], difficulty: 'beginner', type: 'isolation', sets: 2, reps: '10 / side', restSeconds: 45,
    instructions: ['Stand side-on to a cable at chest height.', 'Press the handle straight out and resist rotation.', 'Return to the chest.'],
    safety: ['Keep hips and shoulders square.'],
  }),
  def({
    id: 'bird-dog', name: 'Bird Dog', primaryMuscle: 'core', muscles: ['core', 'glutes', 'back'],
    equipment: ['mat', 'bodyweight'], difficulty: 'beginner', type: 'mobility', sets: 2, reps: '8 / side', restSeconds: 30,
    instructions: ['Start on hands and knees.', 'Extend the opposite arm and leg.', 'Hold briefly, return, and switch.'],
    safety: ['Move slowly; keep the spine still.'],
  }),

  // ── Cardio & mobility (categorised by primary muscle) ──────────────────
  def({
    id: 'incline-walk', name: 'Incline Treadmill Walk', primaryMuscle: 'calves', muscles: ['calves', 'glutes', 'quadriceps'],
    equipment: ['cardio-machine'], difficulty: 'beginner', type: 'cardio', sets: 1, reps: '15–20 min', restSeconds: 0,
    instructions: ['Set a comfortable pace and a 3–8% incline.', 'Walk without holding the handrails if possible.', 'Keep breathing conversational.'],
    safety: ['Use the safety clip.', 'Increase incline gradually.'],
  }),
  def({
    id: 'stationary-bike', name: 'Stationary Bike', primaryMuscle: 'quadriceps', muscles: ['quadriceps', 'hamstrings', 'calves'],
    equipment: ['cardio-machine'], difficulty: 'beginner', type: 'cardio', sets: 1, reps: '10–20 min', restSeconds: 0,
    instructions: ['Adjust seat to hip height.', 'Pedal at an easy-to-moderate effort.', 'Keep a relaxed upper body.'],
    safety: ['Knee should be slightly bent at the bottom of the pedal stroke.'],
  }),
  def({
    id: 'hip-flexor-stretch', name: 'Half-Kneeling Hip Flexor Stretch', primaryMuscle: 'glutes', muscles: ['glutes', 'quadriceps'],
    equipment: ['mat'], difficulty: 'beginner', type: 'mobility', sets: 2, reps: '30 s / side', restSeconds: 15,
    instructions: ['Kneel on one knee with the other foot forward.', 'Squeeze the glute on the kneeling side and shift forward gently.', 'Hold and breathe.'],
    safety: ['Use a pad under the knee.', 'Stretch should feel mild, never painful.'],
  }),
  def({
    id: 'cat-cow', name: 'Cat–Cow', primaryMuscle: 'back', muscles: ['back', 'core'],
    equipment: ['mat'], difficulty: 'beginner', type: 'mobility', sets: 1, reps: '10 slow reps', restSeconds: 0,
    instructions: ['On hands and knees, round your back toward the ceiling.', 'Then let your belly drop and lift your chest.', 'Move slowly with your breath.'],
    safety: ['Move within a pain-free range.'],
  }),
  def({
    id: 'thoracic-rotation', name: 'Thoracic Open Book', primaryMuscle: 'back', muscles: ['back', 'shoulders'],
    equipment: ['mat'], difficulty: 'beginner', type: 'mobility', sets: 1, reps: '8 / side', restSeconds: 0,
    instructions: ['Lie on your side, knees bent, arms extended together.', 'Rotate the top arm open toward the floor behind you.', 'Return slowly.'],
    safety: ['Keep knees stacked to isolate the upper back.'],
  }),
];

export const EXERCISE_MAP = new Map(EXERCISES.map((e) => [e.id, e]));
