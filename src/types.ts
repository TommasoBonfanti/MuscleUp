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
  exercises: { exerciseId: string; sets: number }[]
}

export type ThemePref = 'system' | 'light' | 'dark'
