export type SetType = 'normal' | 'warmup' | 'drop' | 'failure'

export interface WorkoutSet {
  weight?: number // kg
  reps?: number
  distance?: number // km
  seconds?: number
  rpe?: number
  type: SetType
  done: boolean
}

export interface WorkoutExercise {
  exerciseId: string
  notes?: string
  sets: WorkoutSet[]
  linkNext?: boolean // superset with the exercise after it
}

export interface Workout {
  id: string
  name: string
  start: string // ISO date-time
  durationSec: number
  notes?: string
  exercises: WorkoutExercise[]
  source?: 'strong' | 'app'
}

export interface Exercise {
  id: string
  name: string
  category?: string
}

export interface Routine {
  id: string
  name: string
  exercises: { exerciseId: string; sets: number; linkNext?: boolean }[]
}

/**
 * Something to reach by a date.
 * lift: heaviest weight on an exercise · reps: most reps in one set · frequency: workouts per week
 * (average over the last 4 weeks) · custom: anything else, ticked off by hand.
 */
export interface Goal {
  id: string
  type: 'lift' | 'reps' | 'frequency' | 'custom'
  exerciseId?: string
  target?: number
  text?: string
  start: string // ISO date the goal was set
  deadline: string // YYYY-MM-DD
  startValue?: number
  doneAt?: string // custom goals: when ticked off
}

export type ThemePref = 'system' | 'light' | 'dark'
