// Built-in exercise library, named "Exercise (Equipment)" like most trackers (and Strong exports),
// so imported history lines up with it. Curated with the public-domain free-exercise-db as reference.
// Bump CATALOG_VERSION when you add exercises: existing users get the new ones on next start.

export const CATALOG_VERSION = 1

const RAW: Record<string, string> = {
  Chest: `Bench Press (Barbell); Bench Press (Dumbbell); Bench Press (Smith Machine); Bench Press (Machine); Bench Press - Close Grip (Barbell); Bench Press - Wide Grip (Barbell);
    Incline Bench Press (Barbell); Incline Bench Press (Dumbbell); Incline Bench Press (Smith Machine); Incline Chest Press (Machine);
    Decline Bench Press (Barbell); Decline Bench Press (Dumbbell); Decline Bench Press (Smith Machine); Floor Press (Barbell); Floor Press (Dumbbell);
    Chest Press (Machine); Chest Press (Cable); Chest Press (Band); Chest Fly (Dumbbell); Incline Chest Fly (Dumbbell); Decline Chest Fly (Dumbbell);
    Chest Fly (Machine); Chest Fly (Cable); Cable Crossover; Low Cable Crossover; Incline Chest Fly (Cable); Pec Deck (Machine);
    Push Up; Push Up (Knees); Incline Push Up; Decline Push Up; Diamond Push Up; Push Up (Weighted); Chest Dip; Chest Dip (Weighted); Chest Dip (Assisted);
    Pullover (Dumbbell); Pullover (Barbell); Svend Press (Plate); Landmine Press`,
  Back: `Deadlift (Barbell); Deadlift (Dumbbell); Deadlift (Trap Bar); Deadlift (Smith Machine); Sumo Deadlift (Barbell); Deficit Deadlift (Barbell); Rack Pull (Barbell);
    Pull Up; Pull Up (Weighted); Pull Up (Assisted); Pull Up (Band); Chin Up; Chin Up (Weighted); Chin Up (Assisted); Neutral Grip Pull Up; Muscle Up;
    Lat Pulldown (Cable); Lat Pulldown - Close Grip (Cable); Lat Pulldown - Wide Grip (Cable); Lat Pulldown - Underhand (Cable); Lat Pulldown (Machine); Lat Pulldown - Single Arm (Cable);
    Straight Arm Pulldown (Cable); Bent Over Row (Barbell); Bent Over Row (Dumbbell); Bent Over Row - Underhand (Barbell); Pendlay Row (Barbell);
    Single Arm Row (Dumbbell); Seated Row (Cable); Seated Row - Wide Grip (Cable); Seated Row (Machine); Single Arm Row (Cable);
    T-Bar Row; Chest Supported Row (Dumbbell); Chest Supported Row (Machine); Seal Row (Barbell); Meadows Row (Landmine); Inverted Row; Rack Row (Smith Machine);
    Back Extension; Back Extension (Weighted); Reverse Hyperextension; Good Morning (Barbell); Shrug (Barbell); Shrug (Dumbbell); Shrug (Smith Machine); Shrug (Machine);
    Superman`,
  Shoulders: `Overhead Press (Barbell); Overhead Press (Dumbbell); Overhead Press (Smith Machine); Shoulder Press (Machine); Seated Overhead Press (Barbell); Seated Overhead Press (Dumbbell);
    Push Press (Barbell); Arnold Press (Dumbbell); Behind the Neck Press (Barbell); Single Arm Landmine Press; Overhead Press (Kettlebell); Shoulder Press (Cable); Shoulder Press (Band);
    Lateral Raise (Dumbbell); Lateral Raise (Cable); Lateral Raise (Machine); Lateral Raise (Band); Seated Lateral Raise (Dumbbell); Lean Away Lateral Raise (Cable);
    Front Raise (Dumbbell); Front Raise (Barbell); Front Raise (Cable); Front Raise (Plate);
    Rear Delt Fly (Dumbbell); Rear Delt Fly (Cable); Reverse Fly (Machine); Face Pull (Cable); Face Pull (Band); Band Pull Apart;
    Upright Row (Barbell); Upright Row (Dumbbell); Upright Row (Cable); Cuban Press (Dumbbell); External Rotation (Cable); External Rotation (Dumbbell); Internal Rotation (Cable);
    Handstand Push Up; Pike Push Up`,
  Arms: `Bicep Curl (Barbell); Bicep Curl (Dumbbell); Bicep Curl (EZ Bar); Bicep Curl (Cable); Bicep Curl (Machine); Bicep Curl (Band);
    Hammer Curl (Dumbbell); Hammer Curl (Cable); Cross Body Hammer Curl (Dumbbell); Incline Curl (Dumbbell); Preacher Curl (EZ Bar); Preacher Curl (Dumbbell); Preacher Curl (Machine);
    Concentration Curl (Dumbbell); Spider Curl (Dumbbell); Drag Curl (Barbell); Reverse Curl (Barbell); Reverse Curl (EZ Bar); Zottman Curl (Dumbbell); Bayesian Curl (Cable); 21s (Barbell);
    Triceps Pushdown (Cable); Triceps Pushdown - Rope (Cable); Triceps Pushdown - V-Bar (Cable); Reverse Grip Pushdown (Cable); Single Arm Pushdown (Cable);
    Overhead Triceps Extension (Cable); Overhead Triceps Extension (Dumbbell); Overhead Triceps Extension (EZ Bar); Skull Crusher (EZ Bar); Skull Crusher (Barbell); Skull Crusher (Dumbbell);
    Triceps Kickback (Dumbbell); Triceps Kickback (Cable); Triceps Extension (Machine); JM Press (Barbell); Tate Press (Dumbbell); Triceps Dip; Triceps Dip (Weighted); Triceps Dip (Assisted); Bench Dip;
    Wrist Curl (Barbell); Wrist Curl (Dumbbell); Reverse Wrist Curl (Barbell); Reverse Wrist Curl (Dumbbell); Wrist Roller; Plate Pinch; Farmer's Walk (Dumbbell); Farmer's Walk (Trap Bar); Dead Hang`,
  Legs: `Squat (Barbell); Squat (Smith Machine); Squat (Dumbbell); Front Squat (Barbell); High Bar Squat (Barbell); Low Bar Squat (Barbell); Box Squat (Barbell); Pause Squat (Barbell); Zercher Squat (Barbell);
    Goblet Squat (Dumbbell); Goblet Squat (Kettlebell); Hack Squat (Machine); Hack Squat (Barbell); Pendulum Squat (Machine); Belt Squat (Machine); V Squat (Machine); Air Squat; Jump Squat; Pistol Squat; Sissy Squat;
    Leg Press; Leg Press - Single Leg; Leg Press (Horizontal Machine); Bulgarian Split Squat (Dumbbell); Bulgarian Split Squat (Barbell); Bulgarian Split Squat (Smith Machine); Split Squat (Dumbbell);
    Lunge (Dumbbell); Lunge (Barbell); Walking Lunge (Dumbbell); Walking Lunge (Barbell); Reverse Lunge (Dumbbell); Reverse Lunge (Barbell); Lateral Lunge (Dumbbell); Curtsy Lunge (Dumbbell); Step Up (Dumbbell); Step Up (Barbell);
    Leg Extension (Machine); Leg Extension - Single Leg (Machine); Lying Leg Curl (Machine); Seated Leg Curl (Machine); Standing Leg Curl (Machine); Nordic Hamstring Curl; Glute Ham Raise;
    Romanian Deadlift (Barbell); Romanian Deadlift (Dumbbell); Romanian Deadlift (Smith Machine); Single Leg Romanian Deadlift (Dumbbell); Stiff Leg Deadlift (Barbell); Stiff Leg Deadlift (Dumbbell);
    Hip Adduction (Machine); Hip Abduction (Machine); Hip Adduction (Cable); Hip Abduction (Cable); Copenhagen Plank;
    Standing Calf Raise (Machine); Standing Calf Raise (Smith Machine); Standing Calf Raise (Dumbbell); Standing Calf Raise (Bodyweight); Seated Calf Raise (Machine); Seated Calf Raise (Barbell); Calf Press (Leg Press); Donkey Calf Raise; Tibialis Raise`,
  Glutes: `Hip Thrust (Barbell); Hip Thrust (Machine); Hip Thrust (Smith Machine); Hip Thrust (Dumbbell); Single Leg Hip Thrust; Glute Bridge (Barbell); Glute Bridge; Single Leg Glute Bridge;
    Glute Kickback (Cable); Glute Kickback (Machine); Cable Pull Through; Frog Pump; Donkey Kick; Fire Hydrant; Clamshell (Band); Lateral Band Walk`,
  Core: `Plank; Side Plank; Plank (Weighted); Crunch; Crunch (Machine); Crunch (Cable); Decline Crunch; Bicycle Crunch; Reverse Crunch; Sit Up; Sit Up (Weighted); Decline Sit Up; V Up; Toes to Bar;
    Hanging Leg Raise; Hanging Knee Raise; Lying Leg Raise; Captain's Chair Leg Raise; Ab Wheel Rollout; Barbell Rollout; Dead Bug; Bird Dog; Hollow Hold; L-Sit; Flutter Kicks; Mountain Climber;
    Russian Twist; Russian Twist (Weighted); Cable Woodchop; Pallof Press (Cable); Side Bend (Dumbbell); Oblique Crunch; Heel Touches; Dragon Flag; Stomach Vacuum`,
  'Olympic & full body': `Clean (Barbell); Power Clean (Barbell); Hang Clean (Barbell); Hang Power Clean (Barbell); Clean and Jerk (Barbell); Snatch (Barbell); Power Snatch (Barbell); Hang Snatch (Barbell);
    Push Jerk (Barbell); Split Jerk (Barbell); Clean Pull (Barbell); Snatch Pull (Barbell); Thruster (Barbell); Thruster (Dumbbell); Clean and Press (Dumbbell);
    Kettlebell Swing; Single Arm Kettlebell Swing; Kettlebell Clean; Kettlebell Snatch; Turkish Get Up (Kettlebell); Kettlebell Windmill; Kettlebell Halo;
    Burpee; Box Jump; Broad Jump; Wall Ball; Medicine Ball Slam; Battle Ropes; Sled Push; Sled Pull; Tire Flip; Sandbag Carry; Bear Crawl`,
  Cardio: `Running; Running (Treadmill); Walking; Incline Walk (Treadmill); Cycling; Cycling (Indoor); Air Bike; Rowing (Machine); Elliptical; Stair Climber; Swimming; Hiking; Jump Rope; Ski Erg; Jumping Jacks; Sprints`,
  Mobility: `Foam Rolling; Stretching; Yoga; Hip Flexor Stretch; Hamstring Stretch; Shoulder Dislocates (Band); Cat Cow; World's Greatest Stretch; Deep Squat Hold`,
}

export const CATALOG: { name: string; category: string }[] = Object.entries(RAW).flatMap(([category, list]) =>
  list
    .split(';')
    .map((n) => n.trim())
    .filter(Boolean)
    .map((name) => ({ name, category }))
)
