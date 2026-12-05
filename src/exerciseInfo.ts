// Muscles worked + how-to + tips, recognised from the exercise NAME, so it works for the
// built-in library, Strong imports and custom exercises alike. Patterns are checked in order:
// put more specific ones first. Text is our own, written for this app.

export type Muscle =
  | 'chest' | 'front-delts' | 'side-delts' | 'rear-delts' | 'traps' | 'lats' | 'upper-back' | 'lower-back'
  | 'biceps' | 'triceps' | 'forearms' | 'abs' | 'obliques' | 'hip-flexors'
  | 'quads' | 'hamstrings' | 'glutes' | 'adductors' | 'abductors' | 'calves' | 'shins'

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest', 'front-delts': 'Front delts', 'side-delts': 'Side delts', 'rear-delts': 'Rear delts', traps: 'Traps',
  lats: 'Lats', 'upper-back': 'Upper back', 'lower-back': 'Lower back', biceps: 'Biceps', triceps: 'Triceps',
  forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques', 'hip-flexors': 'Hip flexors', quads: 'Quads',
  hamstrings: 'Hamstrings', glutes: 'Glutes', adductors: 'Adductors', abductors: 'Abductors', calves: 'Calves', shins: 'Shins',
}

/** Groups used to browse/filter the exercise list. */
export const GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Full body', 'Cardio', 'Mobility', 'Other'] as const
export type Group = (typeof GROUPS)[number]

export const GROUP_OF: Record<Muscle, Group> = {
  chest: 'Chest', 'front-delts': 'Shoulders', 'side-delts': 'Shoulders', 'rear-delts': 'Shoulders', traps: 'Back', lats: 'Back',
  'upper-back': 'Back', 'lower-back': 'Back', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abs: 'Core',
  obliques: 'Core', 'hip-flexors': 'Core', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', adductors: 'Quads',
  abductors: 'Glutes', calves: 'Calves', shins: 'Calves',
}

export interface ExerciseInfo {
  pattern: string
  group: Group
  primary: Muscle[]
  secondary: Muscle[]
  steps: string[]
  tips: string[]
}

interface Pattern {
  key: string
  re: RegExp
  group?: Group // defaults to the group of the first primary muscle
  primary: Muscle[]
  secondary?: Muscle[]
  steps: string[]
  tips: string[]
}

const P: Pattern[] = [
  // ---------- cardio, mobility, full body ----------
  {
    key: 'Cardio', group: 'Cardio',
    re: /^(running|walking(?! lunge)|cycling|hiking|swimming|aerobics|elliptical|sprints?|jumping jacks|jump rope|stair climber|ski erg|air bike|rowing|incline walk)|\btreadmill\b/,
    primary: ['quads', 'calves'], secondary: ['glutes', 'hamstrings'],
    steps: ['Warm up for 3–5 minutes at an easy pace.', 'Settle into your target effort and keep it steady.', 'Cool down for a few minutes at the end.'],
    tips: ['Most sessions should feel conversational; keep hard efforts short and rare.', 'Log time and distance so you can see progress.'],
  },
  {
    key: 'Mobility', group: 'Mobility',
    re: /\b(stretch\w*|yoga|foam|mobility|dislocates|cat cow|squat hold|dolore)\b/,
    primary: [],
    steps: ['Move slowly into the position until you feel a gentle stretch.', 'Breathe slowly and hold 20–60 seconds, or move in and out with control.', 'Repeat on both sides.'],
    tips: ['A stretch should never be sharp or painful.', 'Short and often beats long and rare.'],
  },
  {
    key: 'Olympic lift', group: 'Full body',
    re: /\b(clean|snatch|jerk|thruster)\b/,
    primary: ['quads', 'glutes', 'traps'], secondary: ['hamstrings', 'front-delts', 'triceps', 'lower-back'],
    steps: ['Start with the bar close, back flat, shoulders over the bar.', 'Drive through the legs and extend the hips explosively; shrug and pull yourself under.', 'Catch the bar solidly, then stand up fully.'],
    tips: ['Keep the bar close to your body the whole way.', 'Learn with an empty bar or PVC pipe; technique first.', 'Fast hips, relaxed arms until the pull-under.'],
  },
  {
    key: 'Hip hinge swing', group: 'Glutes',
    re: /\b(swing|pull through)\b/,
    primary: ['glutes', 'hamstrings'], secondary: ['lower-back', 'abs', 'forearms'],
    steps: ['Stand with feet a bit wider than hips, weight in front of you.', 'Hinge back, letting the weight travel between your legs.', 'Snap the hips forward to stand tall and squeeze the glutes.'],
    tips: ["It's a hinge, not a squat: hips go back, shins stay nearly vertical.", "The arms just guide; the power comes from the hips.", "Don't lean back at the top."],
  },
  {
    key: 'Plyometrics', group: 'Full body',
    re: /\b(burpee|box jump|broad jump|jump squat|pogo|drop jump|lateral box)\b/,
    primary: ['quads', 'glutes', 'calves'], secondary: ['hamstrings'],
    steps: ['Load by dipping quickly into a quarter squat.', 'Explode up (or forward) using the arms.', 'Land softly with bent knees, then reset.'],
    tips: ['Quality over quantity: stop when the jumps get slower.', 'Knees track over the toes on the landing.'],
  },
  {
    key: 'Carry / conditioning', group: 'Full body',
    re: /\b(farmer|carry|sled|tire|bear crawl|battle ropes?|wall ball|slam|get up|windmill|halo)\b/,
    primary: ['forearms', 'traps', 'abs'], secondary: ['quads', 'glutes', 'front-delts'],
    steps: ['Brace your core and stand tall before you start moving.', 'Move with control and steady breathing.', 'Put the weight down safely before grip fails.'],
    tips: ['Ribs down, no leaning to one side.', 'Short, quick steps for carries and sleds.'],
  },

  // ---------- lower body ----------
  {
    key: 'Calf raise', re: /\bcalf\b|\bcalves\b/,
    primary: ['calves'],
    steps: ['Stand with the balls of your feet on a step or platform.', 'Rise as high as you can onto your toes and pause.', 'Lower slowly into a deep stretch.'],
    tips: ['Pause 1–2 s at the bottom: no bouncing.', 'Seated versions hit the deeper soleus more; standing hits the gastrocnemius.'],
  },
  {
    key: 'Tibialis raise', re: /\btibialis\b/,
    primary: ['shins'],
    steps: ['Lean your back on a wall, heels about a foot in front of you.', 'Pull your toes up as high as you can.', 'Lower slowly.'],
    tips: ['Great for knee and shin health; use high reps.'],
  },
  {
    key: 'Hip thrust', re: /\b(hip thrust|glute bridge|frog pump|bridge walk)\b/,
    primary: ['glutes'], secondary: ['hamstrings', 'adductors'],
    steps: ['Upper back on a bench (or floor for bridges), feet flat, shins vertical at the top.', 'Drive through the heels and lift the hips until the body is straight from knees to shoulders.', 'Squeeze the glutes for a second, then lower.'],
    tips: ['Tuck the chin and keep the ribs down; don\'t arch the lower back.', 'If you feel it in the hamstrings, bring the feet closer.'],
  },
  {
    key: 'Triceps kickback', re: /\btriceps? kickback\b/,
    primary: ['triceps'],
    steps: ['Hinge forward, upper arm pinned to your side, parallel to the floor.', 'Straighten the elbow fully, squeezing the triceps.', 'Lower with control without moving the upper arm.'],
    tips: ['Light weight, full lockout.', 'Only the forearm moves.'],
  },
  {
    key: 'Glute kickback', re: /\b(kickback|donkey kick|fire hydrant)\b/,
    primary: ['glutes'], secondary: ['hamstrings', 'abductors'],
    steps: ['Brace on hands/knees or hold a support.', 'Drive one leg back (or out) by squeezing the glute.', 'Pause, then return slowly.'],
    tips: ["Don't arch your back to get the leg higher.", 'Slow and controlled beats heavy and swingy.'],
  },
  {
    key: 'Hip abduction', re: /\b(abduct\w*|lateral (band )?walk|banded lateral|clamshell|monster walk)\b/,
    primary: ['abductors'], secondary: ['glutes'],
    steps: ['Sit or stand tall with resistance at the knees or ankles.', 'Push the knees/legs outward against the resistance.', 'Return slowly.'],
    tips: ['Lean slightly forward on the machine to bias the glutes.', 'Keep tension; avoid letting the weights slam.'],
  },
  {
    key: 'Hip adduction', re: /\b(adduct\w*|copenhagen)\b/,
    primary: ['adductors'],
    steps: ['Sit tall with the pads against the inside of your knees.', 'Squeeze the legs together.', 'Open slowly to a comfortable stretch.'],
    tips: ['Control the stretch at the open position.', 'Strong adductors help squats and protect the groin.'],
  },
  {
    key: 'Leg curl', re: /\b(leg curl|hamstring curl|nordic|glute ham)\b/,
    primary: ['hamstrings'], secondary: ['calves'],
    steps: ['Line your knees up with the machine\'s pivot.', 'Curl your heels toward your glutes.', 'Lower slowly to almost straight.'],
    tips: ['Point the toes up (dorsiflex) for a stronger contraction.', 'Keep the hips down on lying curls.', 'Nordics: lower as slowly as you can, use your hands to push back up.'],
  },
  {
    key: 'Romanian deadlift', re: /\b(romanian|rdl|stiff[ -]?leg\w*|good morning)\b/,
    primary: ['hamstrings', 'glutes'], secondary: ['lower-back', 'forearms'],
    steps: ['Stand tall, soft knees, weight close to your thighs.', 'Push the hips back, sliding the weight down your legs with a flat back.', 'Stop at a strong hamstring stretch, then drive the hips forward to stand.'],
    tips: ['Knees stay softly bent and almost still: it\'s a hip movement.', 'Keep the weight touching your legs.', 'Depth comes from hamstring flexibility; don\'t round to go lower.'],
  },
  {
    key: 'Deadlift', re: /\b(deadlift|rack pull)\b/,
    primary: ['glutes', 'hamstrings', 'lower-back'], secondary: ['quads', 'traps', 'lats', 'forearms'],
    steps: ['Bar over mid-foot, grip just outside the legs, shins touch the bar.', 'Chest up, lats tight ("protect your armpits"), take the slack out of the bar.', 'Push the floor away and stand up, hips and shoulders rising together; lower the same way.'],
    tips: ['Brace hard (big breath into the belly) before each rep.', 'The bar travels in a straight vertical line, close to the legs.', 'Finish by squeezing the glutes, not by leaning back.'],
  },
  {
    key: 'Back extension', re: /\b(back extension|hyperextension|superman|reverse plank)\b/,
    primary: ['lower-back', 'glutes'], secondary: ['hamstrings'],
    steps: ['Set the pad just below your hips.', 'Lower the torso with a neutral spine.', 'Raise until the body is straight; don\'t hyperextend.'],
    tips: ['Round slightly and squeeze glutes to bias the glutes; stay flat to bias the lower back.', 'Hold a plate to the chest to add load.'],
  },
  {
    key: 'Leg extension', re: /\b(leg extension|sissy squat|wall sit)\b/,
    primary: ['quads'],
    steps: ['Line the knee joint up with the machine pivot; pad on the lower shin.', 'Straighten the legs fully and squeeze the quads.', 'Lower slowly.'],
    tips: ['Pause at the top for a second.', 'Lean back slightly to stretch the rectus femoris more.'],
  },
  {
    key: 'Lunge / split squat', re: /\b(lunge\w*|split squat|step[ -]?ups?|pistol|bulgarian)\b/,
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'adductors'],
    steps: ['Take a long stance (or one foot on a bench behind you).', 'Lower straight down until the back knee nearly touches the floor.', 'Drive through the front foot to come back up.'],
    tips: ['Longer stride and slight forward lean = more glutes; shorter = more quads.', 'Front knee tracks over the toes; don\'t let it cave in.', 'Do the weaker leg first.'],
  },
  {
    key: 'Squat / leg press', re: /\b(squat\w*|leg press|hack|belt squat)\b/,
    primary: ['quads', 'glutes'], secondary: ['adductors', 'hamstrings', 'lower-back'],
    steps: ['Feet about shoulder width, toes slightly out; brace your core.', 'Sit down and back between your heels, knees following your toes.', 'Go as deep as you can with a neutral back, then drive up through the whole foot.'],
    tips: ['Big breath and brace before every rep.', 'Knees can travel forward past the toes; that\'s fine.', 'Leg press: don\'t let your lower back peel off the pad at the bottom.'],
  },

  // ---------- shoulders & chest ----------
  {
    key: 'Rear delt fly', re: /\b(rear delt\w*|rear delta|reverse fl\w*|face pull|pull apart|y raise|external rotation|internal rotation)\b/,
    primary: ['rear-delts'], secondary: ['upper-back', 'traps'],
    steps: ['Hinge forward (or face the machine/cable) with slightly bent elbows.', 'Sweep the arms out and back, leading with the elbows.', 'Pause, then return slowly.'],
    tips: ['Think "push the hands out wide", not "squeeze the shoulder blades".', 'Light weight, strict form, high reps.', 'Face pulls: pull to your forehead and rotate the hands back.'],
  },
  {
    key: 'Chest fly', re: /\b(fly|flye|flyes|crossover|pec deck|svend)\b/,
    primary: ['chest'], secondary: ['front-delts'],
    steps: ['Arms out wide with a slight, fixed bend in the elbows.', 'Bring the hands together in a wide arc, squeezing the chest.', 'Open slowly to a comfortable stretch.'],
    tips: ['Keep the elbow angle the same the whole rep: it\'s a hug, not a press.', 'Chest up, shoulders back and down.', 'High-to-low cables hit the lower chest; low-to-high the upper chest.'],
  },
  {
    key: 'Close-grip press', re: /\b(close grip (bench|press)|bench press close|diamond push|jm press)\b/,
    primary: ['triceps'], secondary: ['chest', 'front-delts'],
    steps: ['Grip about shoulder width (narrower for push-ups).', 'Lower with elbows tucked close to your sides.', 'Press up and lock out with the triceps.'],
    tips: ["Too narrow strains the wrists; shoulder width is enough.", 'Elbows stay tucked at roughly 30° from the body.'],
  },
  {
    key: 'Incline press', re: /\bincline (bench|chest|push|dumbbell press|press)/,
    primary: ['chest', 'front-delts'], secondary: ['triceps'],
    steps: ['Set the bench to about 30°; shoulder blades back and down.', 'Lower to the upper chest with elbows at ~45°.', 'Press up and slightly back over the shoulders.'],
    tips: ["Higher angles turn it into a shoulder press; 30° is the sweet spot.", 'Keep your feet planted and a slight arch.'],
  },
  {
    key: 'Chest dip', re: /\b(chest dip|dips? ring|dips|weighted dips)\b/,
    primary: ['chest', 'triceps'], secondary: ['front-delts'],
    steps: ['Support yourself on the bars, arms straight.', 'Lean forward slightly and lower until the shoulders are a bit below the elbows.', 'Press back up to lockout.'],
    tips: ['More forward lean = more chest; upright = more triceps.', "Don't drop too deep if your shoulders complain."],
  },
  {
    key: 'Triceps dip', re: /\b(triceps? dip|bench dip)\b/,
    primary: ['triceps'], secondary: ['chest', 'front-delts'],
    steps: ['Hands on the bars or a bench behind you, body upright.', 'Bend the elbows to lower yourself, elbows pointing back.', 'Press up to full lockout.'],
    tips: ['Stay upright to keep the focus on the triceps.', 'Bench dips: keep the hips close to the bench.'],
  },
  {
    key: 'Shrug', re: /\bshrugs?\b/,
    primary: ['traps'], secondary: ['forearms'],
    steps: ['Hold the weight at your sides or in front.', 'Lift the shoulders straight up toward the ears.', 'Pause, then lower fully.'],
    tips: ["Don't roll the shoulders; straight up and down.", 'Use straps if grip gives out first.'],
  },
  {
    key: 'Shoulder press', re: /\b(overhead press|shoulder press|military|arnold|push press|behind the neck|landmine press|handstand push|pike push|handstand)\b/,
    primary: ['front-delts', 'triceps'], secondary: ['side-delts', 'traps', 'chest'],
    steps: ['Weight at shoulder height, elbows slightly in front of the bar/dumbbells.', 'Brace your core and squeeze the glutes.', 'Press straight overhead, moving your head "through the window" at the top.'],
    tips: ["Don't lean back to finish the rep; keep the ribs down.", 'Full lockout with the biceps next to your ears.', 'Seated versions let you focus on the shoulders.'],
  },
  {
    key: 'Bench / chest press', re: /\b(bench press|chest press|floor press|push ?ups?|decline (bench|press))\b/,
    primary: ['chest'], secondary: ['front-delts', 'triceps'],
    steps: ['Shoulder blades squeezed back and down, feet planted (or body straight for push-ups).', 'Lower with control to the mid/lower chest, elbows at about 45°.', 'Press back up to straight arms.'],
    tips: ['Grip the bar hard and "bend it" to keep the elbows in the right place.', 'Touch the chest lightly; no bouncing.', 'Push-ups: body in one straight line from head to heels.'],
  },
  {
    key: 'Lateral raise', re: /\b(lateral raise|side raise|side laterals?|cuban)\b/,
    primary: ['side-delts'], secondary: ['traps'],
    steps: ['Stand tall, weights at your sides, slight bend in the elbows.', 'Raise the arms out to the sides to shoulder height, leading with the elbows.', 'Lower slowly.'],
    tips: ['Think "push the weights away", out to the walls, not up.', 'Lean slightly forward and keep the traps relaxed.', 'Cables keep tension at the bottom where dumbbells don\'t.'],
  },
  {
    key: 'Upright row', re: /\bupright row\b/,
    primary: ['side-delts', 'traps'], secondary: ['biceps'],
    steps: ['Hold the weight in front of your thighs, grip about shoulder width.', 'Pull up along your body, elbows leading, to lower-chest height.', 'Lower slowly.'],
    tips: ['A wider grip and stopping at chest height is kinder to the shoulders.'],
  },
  {
    key: 'Front raise', re: /\bfront raise\b/,
    primary: ['front-delts'], secondary: ['side-delts', 'chest'],
    steps: ['Stand tall, weight in front of your thighs.', 'Raise to shoulder height with straight arms.', 'Lower slowly.'],
    tips: ["Your front delts already work hard on presses; keep volume modest.", 'No swinging.'],
  },

  // ---------- back ----------
  {
    key: 'Straight-arm pulldown / pullover', re: /\b(straight arm pulldown|pullover)\b/,
    primary: ['lats'], secondary: ['chest', 'triceps'],
    steps: ['Arms nearly straight, weight overhead/in front.', 'Sweep the arms down to your hips (or over your chest) using the lats.', 'Return slowly to a stretch.'],
    tips: ['Keep the elbows soft but fixed.', 'Feel the stretch in the lats at the top.'],
  },
  {
    key: 'Chin-up', re: /\bchin ?ups?\b|\bpulldown underhand\b/,
    primary: ['lats', 'biceps'], secondary: ['upper-back', 'rear-delts', 'forearms'],
    steps: ['Hang with palms facing you, shoulder-width grip.', 'Pull until your chin clears the bar, elbows driving down.', 'Lower all the way to straight arms.'],
    tips: ['Start each rep by pulling the shoulders down.', 'No kipping unless that\'s your goal.'],
  },
  {
    key: 'Pull-up / pulldown', re: /\b(pull ?ups?|pullups?|pulldown|pullarpund|muscle ups?|lever|scapula)\b/,
    primary: ['lats'], secondary: ['biceps', 'upper-back', 'rear-delts', 'forearms'],
    steps: ['Grip a bit wider than shoulders, arms straight.', 'Pull the elbows down toward your back pockets until chin is over the bar (or bar at upper chest).', 'Lower with control to a full hang/stretch.'],
    tips: ['Think "elbows down", not "hands down".', 'Chest up, slight lean back on pulldowns.', 'Use assistance or negatives until you can do clean reps.'],
  },
  {
    key: 'Row', re: /\b(rows?|t[ -]?bar)\b/,
    primary: ['upper-back', 'lats'], secondary: ['biceps', 'rear-delts', 'forearms'],
    steps: ['Brace with a flat back (hinged, seated or chest supported).', 'Pull the handle/weight toward your lower ribs, elbows close to your body.', 'Squeeze the shoulder blades, then let the arms extend fully.'],
    tips: ['Pull with the elbows; your hands are just hooks.', 'Let the shoulder blades move forward at the stretch.', "Don't jerk the torso to move the weight."],
  },

  // ---------- arms ----------
  {
    key: 'Wrist / grip', re: /\b(wrist|pinch|dead hang|roller|grip strength|gripper)\b/,
    primary: ['forearms'],
    steps: ['Support your forearms (or hang/hold).', 'Move only the wrists/hands through the full range.', 'Go slowly, especially on the way down.'],
    tips: ['High reps work well for forearms.'],
  },
  {
    key: 'Hammer / reverse curl', re: /\b(hammer|reverse curl|zottman)\b/,
    primary: ['biceps', 'forearms'],
    steps: ['Stand tall, palms facing each other (hammer) or down (reverse).', 'Curl up without moving the elbows.', 'Lower slowly.'],
    tips: ['Builds the brachialis and forearms: great for arm thickness.'],
  },
  {
    key: 'Biceps curl', re: /\b(curl\w*|21s)\b/,
    primary: ['biceps'], secondary: ['forearms'],
    steps: ['Elbows at your sides (or on the pad), palms up.', 'Curl the weight up while keeping the elbows still.', 'Lower slowly to fully straight arms.'],
    tips: ["Don't swing; if you have to, the weight is too heavy.", 'Full stretch at the bottom matters (incline and Bayesian curls are great for it).', 'Squeeze at the top for a second.'],
  },
  {
    key: 'Triceps extension', re: /\b(triceps?|pushdown|pushdow|skull ?crusher|tate|french press)\b/,
    primary: ['triceps'],
    steps: ['Upper arms fixed (at your sides or overhead).', 'Straighten the elbows fully, squeezing the triceps.', 'Bend back slowly to a good stretch.'],
    tips: ['Overhead versions stretch the long head: include one.', 'Keep the elbows from flaring out.'],
  },

  // ---------- core ----------
  {
    key: 'Rotation / obliques', re: /\b(oblique\w*|twist|woodchop|side bend|side plank|heel touch\w*|pallof|bicycle)\b/,
    primary: ['obliques'], secondary: ['abs'],
    steps: ['Brace your core first.', 'Rotate or bend (or resist rotation for Pallof/side plank) with control.', 'Return slowly and repeat on the other side.'],
    tips: ['Move from the trunk, not the arms.', 'Breathe out on the effort.'],
  },
  {
    key: 'Leg / knee raise', re: /\b(leg raise|knee raise|toes to bar|l[ -]?sit|flutter|dragon flag|v up|seated leg tuck)\b/,
    primary: ['abs', 'hip-flexors'], secondary: ['obliques', 'forearms'],
    steps: ['Hang (or lie) with the body still.', 'Curl the pelvis up as you raise the legs, not just the legs.', 'Lower slowly without swinging.'],
    tips: ['Posterior pelvic tilt at the top is what works the abs.', 'Bend the knees to make it easier.'],
  },
  {
    key: 'Plank / anti-extension', re: /\b(plank|ab wheel|rollout|dead bug|bird dog|hollow|mountain climber|vacuum)\b/,
    primary: ['abs'], secondary: ['obliques', 'front-delts', 'hip-flexors'],
    steps: ['Brace as if someone were about to poke your stomach.', 'Keep a straight line from head to heels (or a flat lower back).', 'Hold or move slowly without the lower back arching.'],
    tips: ['Quality over time: stop when the hips sag.', 'Squeeze the glutes to protect the lower back.'],
  },
  {
    key: 'Crunch / sit-up', re: /\b(crunch\w*|sit ?ups?|abs)\b/,
    primary: ['abs'], secondary: ['obliques'],
    steps: ['Lie (or kneel at the cable) with the core braced.', 'Curl the ribcage toward the pelvis.', 'Lower slowly.'],
    tips: ["Curl the spine; don't pull on your neck.", 'Exhale fully at the top.'],
  },
]

const EMPTY: ExerciseInfo = { pattern: '', group: 'Other', primary: [], secondary: [], steps: [], tips: [] }
const cache = new Map<string, ExerciseInfo>()

export function exerciseInfo(name: string): ExerciseInfo {
  let info = cache.get(name)
  if (info) return info
  const n = name.toLowerCase().replace(/[-_/]+/g, ' ').replace(/\s+/g, ' ')
  const p = P.find((x) => x.re.test(n))
  info = p
    ? { pattern: p.key, group: p.group ?? (p.primary[0] ? GROUP_OF[p.primary[0]] : 'Other'), primary: p.primary, secondary: p.secondary ?? [], steps: p.steps, tips: p.tips }
    : EMPTY
  cache.set(name, info)
  return info
}

export const demoSearchUrl = (name: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form`)}`
