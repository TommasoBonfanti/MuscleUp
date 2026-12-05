import type { Workout, WorkoutSet } from './types'

/** Estimated one-rep max (Epley). Only from sets of ≤ 12 reps: beyond that the estimate is meaningless. */
export const MAX_E1RM_REPS = 12
export const e1rm = (w = 0, r = 0) =>
  r <= 0 || w <= 0 || r > MAX_E1RM_REPS ? 0 : r === 1 ? w : w * (1 + r / 30)

export const setVolume = (s: WorkoutSet) => (s.weight ?? 0) * (s.reps ?? 0)

export const workoutVolume = (w: Workout) =>
  w.exercises.reduce((t, e) => t + e.sets.filter((s) => s.done && s.type !== 'warmup').reduce((a, s) => a + setVolume(s), 0), 0)

export const fmtNum = (n: number, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString()

export const fmtDuration = (sec: number) => {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

export const fmtSet = (s: WorkoutSet) => {
  if (s.weight != null && s.reps != null) return `${fmtNum(s.weight)} kg × ${s.reps}`
  if (s.reps != null) return `${s.reps} reps`
  if (s.distance != null) return `${fmtNum(s.distance, 2)} km${s.seconds ? ` · ${fmtDuration(s.seconds)}` : ''}`
  if (s.seconds != null) return fmtDuration(s.seconds)
  return '–'
}

/** Sets from the most recent workout (before `before`) that contains this exercise. */
export function previousSets(workouts: Workout[], exerciseId: string, beforeIso?: string): WorkoutSet[] {
  const sorted = [...workouts].sort((a, b) => b.start.localeCompare(a.start))
  for (const w of sorted) {
    if (beforeIso && w.start >= beforeIso) continue
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId)
    if (ex && ex.sets.some((s) => s.done)) return ex.sets.filter((s) => s.done)
  }
  return []
}

export interface ExercisePoint {
  date: string
  best1rm: number
  bestWeight: number
  volume: number
}

export function exerciseHistory(workouts: Workout[], exerciseId: string): ExercisePoint[] {
  const pts: ExercisePoint[] = []
  for (const w of workouts) {
    for (const e of w.exercises) {
      if (e.exerciseId !== exerciseId) continue
      const sets = e.sets.filter((s) => s.done && s.type !== 'warmup')
      if (!sets.length) continue
      pts.push({
        date: w.start,
        best1rm: Math.max(...sets.map((s) => e1rm(s.weight, s.reps))),
        bestWeight: Math.max(...sets.map((s) => s.weight ?? 0)),
        volume: sets.reduce((a, s) => a + setVolume(s), 0),
      })
    }
  }
  return pts.sort((a, b) => a.date.localeCompare(b.date))
}
