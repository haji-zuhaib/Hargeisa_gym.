/**
 * Static training program and app metadata.
 *
 * Exercise ids are stable strings (never array indexes) so saved progress
 * survives any future re-ordering of the program.
 */

export const APP = Object.freeze({
  name: 'Hargeisa Gym',
  version: '4.0.0',
  /** Schema version written into backup files. */
  backupSchema: 2,
});

const IMG = (n) => `assets/exercises/ex-${String(n).padStart(2, '0')}.svg`;

/**
 * @typedef {Object} Exercise
 * @property {string} id        Stable identifier, unique across the program.
 * @property {string} name
 * @property {string} muscle    Primary muscle group (display label).
 * @property {string} sets      Sets × reps prescription.
 * @property {number} rest      Suggested rest between sets, in seconds.
 * @property {string} image     Illustration path.
 * @property {string} how       How to perform the movement.
 * @property {string} cue       Key technique / safety cue.
 */

/** @type {ReadonlyArray<{key:string, short:string, label:string, name:string, banner:string, exercises: Exercise[]}>} */
export const DAYS = [
  {
    key: 'mon', short: 'Mon', label: 'Monday', name: 'Chest & Triceps',
    banner: 'assets/banners/day-mon.svg',
    exercises: [
      { id: 'mon-bench-press', name: 'Barbell Bench Press', muscle: 'Chest', sets: '3 × 8–10', rest: 150, image: IMG(1),
        how: 'Lie on the bench with feet planted. Lower the bar to mid-chest, then press up smoothly.',
        cue: 'Keep shoulder blades stable; use a spotter for challenging sets.' },
      { id: 'mon-incline-db-press', name: 'Incline Dumbbell Press', muscle: 'Upper chest', sets: '3 × 8–10', rest: 120, image: IMG(2),
        how: 'Set the bench to a modest incline. Lower dumbbells beside the upper chest, then press upward.',
        cue: 'Keep wrists stacked over elbows and avoid bouncing at the bottom.' },
      { id: 'mon-cable-fly', name: 'Cable Chest Fly', muscle: 'Chest', sets: '3 × 12', rest: 75, image: IMG(3),
        how: 'Stand between cable pulleys. Bring hands together in front of your chest with a slight elbow bend.',
        cue: 'Use a light load and avoid overstretching the shoulders.' },
      { id: 'mon-rope-pushdown', name: 'Rope Triceps Pushdown', muscle: 'Triceps', sets: '3 × 10–12', rest: 75, image: IMG(4),
        how: 'Keep elbows close to your sides and extend the rope down until arms are straight.',
        cue: 'Do not swing your torso; control the return.' },
      { id: 'mon-overhead-extension', name: 'Overhead Triceps Extension', muscle: 'Triceps', sets: '2 × 10–12', rest: 75, image: IMG(5),
        how: 'Hold one dumbbell overhead. Bend elbows to lower it behind your head, then extend.',
        cue: 'Keep upper arms steady and use a comfortable range.' },
    ],
  },
  {
    key: 'tue', short: 'Tue', label: 'Tuesday', name: 'Back & Biceps',
    banner: 'assets/banners/day-tue.svg',
    exercises: [
      { id: 'tue-lat-pulldown', name: 'Lat Pulldown', muscle: 'Lats', sets: '3 × 8–12', rest: 120, image: IMG(6),
        how: 'Grip the bar slightly wider than shoulders. Pull toward the upper chest while keeping torso steady.',
        cue: 'Do not pull behind your neck or lean back excessively.' },
      { id: 'tue-seated-row', name: 'Seated Cable Row', muscle: 'Mid back', sets: '3 × 10–12', rest: 105, image: IMG(7),
        how: 'Sit tall, brace your trunk and pull the handle toward your waist.',
        cue: 'Avoid rounding your lower back or jerking the weight.' },
      { id: 'tue-barbell-row', name: 'Bent-Over Barbell Row', muscle: 'Back', sets: '3 × 8–10', rest: 150, image: IMG(8),
        how: 'Hinge at hips with a neutral spine. Row the bar toward your lower ribs.',
        cue: 'Keep your trunk stable and use a load you can control.' },
      { id: 'tue-db-curl', name: 'Dumbbell Biceps Curl', muscle: 'Biceps', sets: '3 × 10–12', rest: 75, image: IMG(9),
        how: 'Stand tall and curl dumbbells without moving your upper arms forward.',
        cue: 'Avoid body swing; lower the weight slowly.' },
      { id: 'tue-hammer-curl', name: 'Hammer Curl', muscle: 'Biceps & forearms', sets: '2 × 10–12', rest: 75, image: IMG(10),
        how: 'Hold dumbbells with palms facing each other. Curl while keeping wrists neutral.',
        cue: 'Keep elbows near your torso.' },
    ],
  },
  {
    key: 'wed', short: 'Wed', label: 'Wednesday', name: 'Legs',
    banner: 'assets/banners/day-wed.svg',
    exercises: [
      { id: 'wed-squat', name: 'Barbell Squat', muscle: 'Quads & glutes', sets: '3 × 6–10', rest: 180, image: IMG(11),
        how: 'Brace your core, sit between your hips and stand by driving through the floor.',
        cue: 'Keep knees tracking in line with toes; use a comfortable depth.' },
      { id: 'wed-leg-press', name: 'Leg Press', muscle: 'Quads', sets: '3 × 10–12', rest: 120, image: IMG(12),
        how: 'Lower the platform under control until your hips remain comfortably on the pad. Press without locking knees hard.',
        cue: 'Keep your lower back against the support.' },
      { id: 'wed-leg-extension', name: 'Leg Extension', muscle: 'Quads', sets: '3 × 12', rest: 75, image: IMG(13),
        how: 'Extend knees smoothly until legs are nearly straight, then lower slowly.',
        cue: 'Avoid kicking or slamming the weight stack.' },
      { id: 'wed-leg-curl', name: 'Lying Leg Curl', muscle: 'Hamstrings', sets: '3 × 10–12', rest: 90, image: IMG(14),
        how: 'Curl heels toward your hips, pause briefly, then lower with control.',
        cue: 'Keep hips down against the pad.' },
      { id: 'wed-calf-raise', name: 'Standing Calf Raise', muscle: 'Calves', sets: '4 × 12–15', rest: 60, image: IMG(15),
        how: 'Rise onto the balls of your feet, pause at the top and lower through a comfortable stretch.',
        cue: 'Avoid bouncing; use full controlled movement.' },
    ],
  },
  {
    key: 'thu', short: 'Thu', label: 'Thursday', name: 'Shoulders & Abs',
    banner: 'assets/banners/day-thu.svg',
    exercises: [
      { id: 'thu-shoulder-press', name: 'Seated Dumbbell Shoulder Press', muscle: 'Shoulders', sets: '3 × 8–10', rest: 120, image: IMG(16),
        how: 'Start with dumbbells near shoulder height. Press overhead and lower slowly.',
        cue: 'Keep ribs down and avoid excessive lower-back arch.' },
      { id: 'thu-lateral-raise', name: 'Dumbbell Lateral Raise', muscle: 'Side delts', sets: '3 × 12–15', rest: 60, image: IMG(17),
        how: 'Raise arms out to the sides with soft elbows until around shoulder height.',
        cue: 'Use light weights and avoid swinging.' },
      { id: 'thu-rear-delt', name: 'Reverse Pec Deck / Rear Delt Fly', muscle: 'Rear delts', sets: '3 × 12–15', rest: 60, image: IMG(18),
        how: 'Face the machine pad and open arms outward, focusing on the rear shoulders.',
        cue: 'Keep neck relaxed and shoulders away from ears.' },
      { id: 'thu-cable-crunch', name: 'Kneeling Cable Crunch', muscle: 'Abs', sets: '3 × 12–15', rest: 60, image: IMG(19),
        how: 'Kneel at a cable station and curl ribs toward pelvis while keeping hips mostly still.',
        cue: 'Do not simply pull the rope down with your arms.' },
      { id: 'thu-plank', name: 'Forearm Plank', muscle: 'Core', sets: '3 × 30–45 sec', rest: 60, image: IMG(20),
        how: 'Support your body on forearms and toes. Brace your abdomen and keep a straight line.',
        cue: 'Stop when your hips sag or your lower back feels strained.' },
    ],
  },
  {
    key: 'fri', short: 'Fri', label: 'Friday', name: 'Upper Body',
    banner: 'assets/banners/day-fri.svg',
    exercises: [
      { id: 'fri-incline-db-press', name: 'Incline Dumbbell Press', muscle: 'Upper chest', sets: '3 × 10', rest: 105, image: IMG(2),
        how: 'Press dumbbells from a modest incline bench with a controlled range.',
        cue: 'Use a lighter load than Monday if your chest is still fatigued.' },
      { id: 'fri-supported-row', name: 'Chest-Supported Row', muscle: 'Mid back', sets: '3 × 10', rest: 105, image: IMG(7),
        how: 'Support your chest on an incline bench and pull elbows back evenly.',
        cue: 'Avoid shrugging shoulders toward ears.' },
      { id: 'fri-lat-pulldown', name: 'Lat Pulldown', muscle: 'Lats', sets: '2 × 12', rest: 90, image: IMG(6),
        how: 'Pull the bar toward upper chest while keeping torso stable.',
        cue: 'Focus on smooth repetitions.' },
      { id: 'fri-lateral-raise', name: 'Dumbbell Lateral Raise', muscle: 'Side delts', sets: '2 × 15', rest: 60, image: IMG(17),
        how: 'Raise dumbbells to the sides with control.',
        cue: 'Stop around shoulder height.' },
      { id: 'fri-curl', name: 'EZ-Bar or Dumbbell Curl', muscle: 'Biceps', sets: '2 × 12', rest: 60, image: IMG(9),
        how: 'Curl the weight without swinging your torso.',
        cue: 'Lower slowly.' },
      { id: 'fri-pushdown', name: 'Cable Triceps Pushdown', muscle: 'Triceps', sets: '2 × 12', rest: 60, image: IMG(4),
        how: 'Extend elbows while keeping upper arms close to your sides.',
        cue: 'Keep the movement controlled.' },
    ],
  },
];

/** Quick lookup: exercise id → { exercise, day }. */
export const EXERCISE_INDEX = new Map(
  DAYS.flatMap((day) => day.exercises.map((exercise) => [exercise.id, { exercise, day }])),
);

export const REST_PRESETS = [60, 90, 120, 180];

export const BANNERS = Object.freeze({
  hero: 'assets/banners/hero.svg',
  rest: 'assets/banners/rest.svg',
});

/** Guide content, rendered as an accordion on the Guide page. */
export const GUIDE = [
  { title: 'Warm up', body: 'Do 5–10 minutes of easy movement, followed by lighter practice sets before heavy lifts.' },
  { title: 'Progressive overload', body: 'When you reach the top of the rep range with good form on every set, increase the load slightly next time.' },
  { title: 'Recovery', body: 'Sleep 7–9 hours. Keep Saturday and Sunday for recovery, walking or gentle mobility. If recovery suffers, reduce one set per exercise.' },
  { title: 'Calories', body: 'For gradual weight gain, start with roughly 200–300 extra calories per day and monitor your weekly average weight.' },
  { title: 'Protein', body: 'A practical daily target is about 1.6–2.2 g per kg of body weight. Include eggs, milk, beans, lentils, fish or meat when available.' },
  { title: 'Exercise form', body: 'Tap an exercise in the Workout tab to open its illustration and step-by-step technique cues. Images are stored in the app for offline viewing.' },
];
