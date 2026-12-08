// Preset exercises per built-in muscle group, shown when adding an exercise to a workout.
// [name, drawing (assets/drawings/<slug>.png), rank lift id or null]
// Names are unique across groups: Progress keeps history by name, so one name in two groups
// would mix them. A preset only joins your saved exercises once you pick it.
// Drawings marked "stand-in" are the closest existing drawing; there's none of that exact movement.

export const PRESETS = {
  chest: [
    ['Bench Press', 'bench-press', 'bench_press'],
    ['Incline Bench Press', 'incline-bench-press', 'incline_bench_press'],
    ['Decline Bench Press', 'decline-bench-press', null],
    ['Smith Machine Bench Press', 'smith-machine-bench-press', null],
    ['Dumbbell Bench Press', 'dumbbell-bench-press', 'dumbbell_bench_press'],
    ['Incline Dumbbell Press', 'incline-dumbbell-press', 'incline_dumbbell_press'],
    ['Dumbbell Fly', 'dumbbell-fly', null],
    ['Cable Fly', 'cable-fly', null],
    ['Incline Cable Fly', 'incline-cable-fly', null],
    ['Machine Chest Press', 'machine-chest-press', null],
    ['Pec Deck', 'pec-deck', null],
    ['Push-up', 'push-up', null],
    ['Chest Dip', 'chest-dip', null],
  ],
  back: [
    ['Deadlift', 'deadlift', 'deadlift'],
    ['Barbell Row', 'barbell-row', 'bent_over_row'],
    ['Pendlay Row', 'pendlay-row', null],
    ['T-Bar Row', 't-bar-row', null],
    ['Rack Pull', 'rack-pull', null],
    ['Barbell Shrug', 'shrug', null],
    ['One-Arm Dumbbell Row', 'one-arm-dumbbell-row', null],
    ['Dumbbell Shrug', 'dumbbell-shrug', null],
    ['Lat Pulldown', 'lat-pulldown', 'lat_pulldown'],
    ['Close-Grip Lat Pulldown', 'close-grip-lat-pulldown', null],
    ['Seated Cable Row', 'seated-row', 'seated_cable_row'],
    ['Single-Arm Cable Row', 'single-arm-cable-row', null],
    ['Straight-Arm Pulldown', 'straight-arm-pulldown', null],
    ['Machine Row', 'machine-row', null],
    ['Pull-up', 'pull-up', 'pull_ups'],
    ['Chin-up', 'chin-up', null],
  ],
  shoulders: [
    ['Overhead Press', 'overhead-press', 'shoulder_press'],
    ['Push Press', 'push-press', null],
    ['Landmine Press', 'landmine-press', null],
    ['Dumbbell Shoulder Press', 'seated-dumbbell-press', 'dumbbell_shoulder_press'],
    ['Arnold Press', 'arnold-press', null],
    ['Standing Dumbbell Press', 'standing-dumbbell-press', null],
    ['Front Raise', 'front-raise', null],
    ['Cable Front Raise', 'cable-front-raise', null],
    ['Plate Front Raise', 'plate-front-raise', null],
    ['Machine Shoulder Press', 'machine-shoulder-press', null],
    ['Smith Machine Shoulder Press', 'machine-shoulder-press', null], // stand-in
    ['Pike Push-up', 'pike-push-up', null],
  ],
  'side delts': [
    ['Lateral Raise', 'lateral-raise', 'lateral_raise'],
    ['Seated Lateral Raise', 'lateral-raise', null], // stand-in
    ['Lean-Away Lateral Raise', 'lateral-raise', null], // stand-in
    ['Side-Lying Lateral Raise', 'lateral-raise', null], // stand-in
    ['Dumbbell Upright Row', 'upright-row', null], // stand-in
    ['Cable Lateral Raise', 'cable-lateral-raise', null],
    ['Cable Upright Row', 'upright-row', null], // stand-in
    ['Machine Lateral Raise', 'machine-lateral-raise', null],
    ['Upright Row', 'upright-row', null],
    ['Prone Y Raise', 'prone-y-raise', null],
  ],
  'rear delts': [
    ['Rear Delt Fly', 'rear-delt-fly', null],
    ['Bent-Over Rear Delt Raise', 'bent-over-rear-delt-raise', null],
    ['Seated Rear Delt Fly', 'rear-delt-fly', null], // stand-in
    ['Chest-Supported Rear Delt Row', 'chest-supported-row', null], // stand-in
    ['Cable Rear Delt Fly', 'cable-rear-delt-fly', null],
    ['Face Pull', 'face-pull', null],
    ['Reverse Pec Deck', 'reverse-pec-deck', null],
    ['Barbell Rear Delt Row', 'barbell-row', null], // stand-in
    ['Prone T Raise', 'prone-t-raise', null],
    ['Reverse Snow Angel', 'reverse-snow-angel', null],
  ],
  biceps: [
    ['Barbell Curl', 'ez-bar-curl', 'barbell_curl'],
    ['EZ-Bar Curl', 'ez-bar-curl', null],
    ['Drag Curl', 'drag-curl', null],
    ['Dumbbell Curl', 'bicep-curl', 'dumbbell_curl'],
    ['Hammer Curl', 'hammer-curl', null],
    ['Incline Dumbbell Curl', 'incline-dumbbell-curl', null],
    ['Concentration Curl', 'concentration-curl', null],
    ['Spider Curl', 'spider-curl', null],
    ['Preacher Curl', 'preacher-curl', null],
    ['Cable Curl', 'cable-curl', null],
    ['Rope Hammer Curl', 'rope-hammer-curl', null],
    ['Machine Preacher Curl', 'preacher-curl', null], // stand-in
    ['Close-Grip Chin-up', 'chin-up', null], // stand-in
  ],
  triceps: [
    ['Tricep Pushdown', 'tricep-pushdown', 'tricep_pushdown'],
    ['Rope Tricep Pushdown', 'rope-tricep-pushdown', null],
    ['Overhead Tricep Extension', 'overhead-tricep-extension', null],
    ['Dumbbell Overhead Tricep Extension', 'dumbbell-overhead-tricep-extension', null],
    ['Dumbbell Skull Crusher', 'dumbbell-skull-crusher', null],
    ['Tricep Kickback', 'tricep-kickback', null],
    ['Skull Crusher', 'skull-crusher', null],
    ['Close-Grip Bench Press', 'close-grip-bench-press', null],
    ['Dips', 'dip', 'dips'],
    ['Bench Dip', 'bench-dip', null],
    ['Diamond Push-up', 'diamond-push-up', null],
    ['Assisted Dip', 'assisted-dip', null],
  ],
  forearms: [
    ['Wrist Curl', 'wrist-curl', null],
    ['Reverse Wrist Curl', 'wrist-extension', null],
    ['Reverse Curl', 'reverse-curl', null],
    ['Dumbbell Wrist Curl', 'wrist-curl', null], // stand-in
    ['Zottman Curl', 'hammer-curl', null], // stand-in
    ["Farmer's Carry", 'dumbbell-shrug', null], // stand-in
    ['Cable Wrist Curl', 'wrist-curl', null], // stand-in
    ['Cable Reverse Curl', 'reverse-curl', null], // stand-in
    ['Plate Pinch', 'dumbbell-shrug', null], // stand-in
    ['Wrist Roller', 'wrist-extension', null], // stand-in
    ['Dead Hang', 'scapular-pull-up', null], // stand-in
  ],
  quads: [
    ['Squat', 'squat', 'squat'],
    ['Front Squat', 'front-squat', null],
    ['Smith Machine Squat', 'smith-machine-squat', null],
    ['Hack Squat', 'hack-squat', null],
    ['Leg Press', 'leg-press', 'leg_press'],
    ['Leg Extension', 'leg-extension', 'leg_extension'],
    ['Belt Squat', 'belt-squat', null],
    ['Goblet Squat', 'goblet-squat', null],
    ['Bulgarian Split Squat', 'bulgarian-split-squat', null],
    ['Walking Lunge', 'walking-lunge', null],
    ['Step-Up', 'step-up', null],
    ['Sissy Squat', 'sissy-squat', null],
  ],
  hamstrings: [
    ['Romanian Deadlift', 'romanian-deadlift', 'romanian_deadlift'],
    ['Good Morning', 'good-morning', null],
    ['Stiff-Leg Deadlift', 'romanian-deadlift', null], // stand-in
    ['Dumbbell Romanian Deadlift', 'dumbbell-romanian-deadlift', null],
    ['Single-Leg Romanian Deadlift', 'single-leg-romanian-deadlift', null],
    ['Kettlebell Swing', 'kettlebell-swing', null],
    ['Lying Leg Curl', 'lying-leg-curl', 'lying_leg_curl'],
    ['Seated Leg Curl', 'seated-leg-curl', null],
    ['Cable Pull-Through', 'cable-pull-through', null],
    ['Nordic Hamstring Curl', 'nordic-hamstring-curl', null],
    ['Stability Ball Hamstring Curl', 'stability-ball-hamstring-curl', null],
  ],
  glutes: [
    ['Hip Thrust', 'hip-thrust', null],
    ['Sumo Deadlift', 'sumo-deadlift', null],
    ['Smith Machine Hip Thrust', 'smith-machine-hip-thrust', null],
    ['Dumbbell Hip Thrust', 'dumbbell-hip-thrust', null],
    ['Reverse Lunge', 'reverse-lunge', null],
    ['Cable Kickback', 'cable-kickback', null],
    ['Cable Standing Hip Abduction', 'cable-standing-hip-abduction', null],
    ['Machine Glute Kickback', 'machine-glute-kickback', null],
    ['Hip Abduction Machine', 'hip-abduction-machine', null],
    ['Glute Bridge', 'glute-bridge', null],
    ['Single-Leg Glute Bridge', 'single-leg-glute-bridge', null],
    ['Donkey Kick', 'donkey-kick', null],
  ],
  calves: [
    ['Standing Calf Raise', 'standing-calf-raise', null],
    ['Seated Calf Raise', 'seated-calf-raise', null],
    ['Leg Press Calf Raise', 'leg-press-calf-raise', null],
    ['Donkey Calf Raise', 'donkey-calf-raise', null],
    ['Smith Machine Calf Raise', 'standing-calf-raise', null], // stand-in
    ['Barbell Calf Raise', 'calf-raise', null], // stand-in (the drawing this name already had)
    ['Dumbbell Calf Raise', 'single-leg-calf-raise', null], // stand-in
    ['Seated Dumbbell Calf Raise', 'seated-calf-raise', null], // stand-in
    ['Calf Raise', 'calf-raise', null],
    ['Single-Leg Calf Raise', 'single-leg-calf-raise', null],
  ],
  abs: [
    ['Crunch', 'crunch', null],
    ['Hanging Leg Raise', 'hanging-leg-raise', null],
    ['Hanging Knee Raise', 'hanging-knee-raise', null],
    ['Ab Wheel Rollout', 'ab-wheel', null],
    ['Lying Leg Raise', 'lying-leg-raise', null],
    ['Decline Sit-Up', 'decline-sit-up', null],
    ["Captain's Chair Knee Raise", 'captains-chair-knee-raise', null],
    ['Cable Crunch', 'cable-crunch', null],
    ['Cable Woodchop', 'cable-woodchop', null],
    ['Pallof Press', 'pallof-press', null],
    ['Weighted Crunch', 'weighted-crunch', null],
    ['Russian Twist', 'russian-twist', null],
    ['Dumbbell Side Bend', 'dumbbell-side-bend', null],
  ],
};

// Preset name (lowercased) → drawing slug, for drawings.js.
export const PRESET_DRAWING = new Map(Object.values(PRESETS).flat().map(([name, slug]) => [name.toLowerCase(), slug]));
