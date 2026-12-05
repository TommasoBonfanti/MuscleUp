import Dexie, { type Table } from 'dexie'
import type { Exercise, Routine, Workout } from './types'

// Everything is stored locally on the device (IndexedDB). Nothing leaves the phone.
class LiftDB extends Dexie {
  workouts!: Table<Workout, string>
  exercises!: Table<Exercise, string>
  routines!: Table<Routine, string>
  kv!: Table<{ key: string; value: unknown }, string>

  constructor() {
    super('lift')
    this.version(1).stores({
      workouts: 'id, start',
      exercises: 'id, &name',
      routines: 'id',
      kv: 'key',
    })
  }
}

export const db = new LiftDB()

export const uid = () => crypto.randomUUID()

export async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await db.kv.get(key))?.value as T | undefined
}
export async function kvSet(key: string, value: unknown) {
  await db.kv.put({ key, value })
}
export async function kvDel(key: string) {
  await db.kv.delete(key)
}

/** Find an exercise by name (case-insensitive) or create it. */
export async function getOrCreateExercise(name: string, category?: string): Promise<Exercise> {
  const clean = name.trim()
  const all = await db.exercises.toArray()
  const found = all.find((e) => e.name.toLowerCase() === clean.toLowerCase())
  if (found) return found
  const ex: Exercise = { id: uid(), name: clean, category }
  await db.exercises.add(ex)
  return ex
}

const DEFAULT_EXERCISES: [string, string][] = [
  ['Bench Press (Barbell)', 'Chest'],
  ['Incline Bench Press (Dumbbell)', 'Chest'],
  ['Chest Fly (Cable)', 'Chest'],
  ['Squat (Barbell)', 'Legs'],
  ['Deadlift (Barbell)', 'Back'],
  ['Romanian Deadlift (Barbell)', 'Legs'],
  ['Leg Press', 'Legs'],
  ['Leg Curl (Machine)', 'Legs'],
  ['Leg Extension (Machine)', 'Legs'],
  ['Calf Raise (Machine)', 'Legs'],
  ['Overhead Press (Barbell)', 'Shoulders'],
  ['Lateral Raise (Dumbbell)', 'Shoulders'],
  ['Pull Up', 'Back'],
  ['Lat Pulldown (Cable)', 'Back'],
  ['Bent Over Row (Barbell)', 'Back'],
  ['Seated Row (Cable)', 'Back'],
  ['Bicep Curl (Dumbbell)', 'Arms'],
  ['Triceps Pushdown (Cable)', 'Arms'],
  ['Plank', 'Core'],
  ['Running', 'Cardio'],
]

let seeding: Promise<void> | undefined
export function seedIfEmpty() {
  seeding ??= db.transaction('rw', db.exercises, async () => {
    if ((await db.exercises.count()) > 0) return
    await db.exercises.bulkAdd(DEFAULT_EXERCISES.map(([name, category]) => ({ id: uid(), name, category })))
  })
  return seeding
}
