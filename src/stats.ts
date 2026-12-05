import type { Workout, WorkoutSet } from './types'

/** Estimated one-rep max (Epley). Only from sets of ≤ 12 reps: beyond that the estimate is meaningless. */
export const MAX_E1RM_REPS = 12
export const e1rm = (w = 0, r = 0) =>
  r <= 0 || w <= 0 || r > MAX_E1RM_REPS ? 0 : r === 1 ? w : w * (1 + r / 30)

export const setVolume = (s: WorkoutSet) => (s.weight ?? 0) * (s.reps ?? 0)

export const workoutVolume = (w: Workout) =>
  w.exercises.reduce((t, e) => t + e.sets.filter((s) => s.done && s.type !== 'warmup').reduce((a, s) => a + setVolume(s), 0), 0)

export const fmtNum = (n: number, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString(LOCALE)

/** The app is in English; dates and numbers follow (UK style: 5 Dec 2026, 1.5). */
export const LOCALE = 'en-GB'

/** A length of time for reading: "1 h 5 min", "45 min". */
export const fmtLength = (sec: number) => {
  const m = Math.round(sec / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`
}

/** A running clock: "1:05:12", "4:07". */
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

/** One session of one exercise (warm-ups left out). */
export interface LiftSession {
  date: string
  workoutId: string
  top: number // heaviest weight lifted
  topReps: number // reps done at that weight
  bestReps: number // most reps in one set
  volume: number
  e1rm: number
}

export function liftSessions(workouts: Workout[], exerciseId: string): LiftSession[] {
  const out: LiftSession[] = []
  for (const w of workouts) {
    const sets = w.exercises
      .filter((e) => e.exerciseId === exerciseId)
      .flatMap((e) => e.sets)
      .filter((s) => s.done && s.type !== 'warmup')
    if (!sets.length) continue
    const top = Math.max(0, ...sets.map((s) => s.weight ?? 0))
    out.push({
      date: w.start,
      workoutId: w.id,
      top,
      topReps: Math.max(0, ...sets.filter((s) => (s.weight ?? 0) === top).map((s) => s.reps ?? 0)),
      bestReps: Math.max(0, ...sets.map((s) => s.reps ?? 0)),
      volume: sets.reduce((a, s) => a + setVolume(s), 0),
      e1rm: Math.max(0, ...sets.map((s) => e1rm(s.weight, s.reps))),
    })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

export type LiftMetric = 'top' | 'bestReps' | 'volume' | 'e1rm'

/** The all-time best so far at each session, and whether that session set a new record. */
export function withRecords(sessions: LiftSession[], metric: LiftMetric) {
  let best = 0
  return sessions
    .filter((s) => s[metric] > 0)
    .map((s) => {
      const v = s[metric]
      const pr = v > best
      best = Math.max(best, v)
      return { date: s.date, v, best, pr }
    })
}

/** Best session for a metric (first time it was reached). */
export const bestOf = (sessions: LiftSession[], metric: LiftMetric) =>
  sessions.reduce<LiftSession | undefined>((b, s) => (s[metric] > (b?.[metric] ?? 0) ? s : b), undefined)

/**
 * What to aim for today, from last session's working sets (double progression):
 * every set at the top weight reached 8+ reps → go up a step in weight; otherwise
 * stay at that weight and add a rep to the weakest set. Bodyweight: one more rep.
 */
export function nextTarget(prev: WorkoutSet[]): { weight?: number; reps: number; text: string } | undefined {
  const work = prev.filter((s) => s.type !== 'warmup' && (s.reps ?? 0) > 0)
  if (!work.length) return
  const top = Math.max(0, ...work.map((s) => s.weight ?? 0))
  const atTop = work.filter((s) => (s.weight ?? 0) === top).map((s) => s.reps!)
  const weakest = Math.min(...atTop)
  if (top === 0) {
    const r = Math.max(...atTop) + 1
    return { reps: r, text: `${r} reps` }
  }
  if (weakest >= 8) {
    const w = top + (top >= 40 ? 2.5 : top >= 10 ? 2 : 1)
    return { weight: w, reps: weakest, text: `${fmtNum(w, 2)} kg × ${weakest - 2}–${weakest}` }
  }
  return { weight: top, reps: weakest + 1, text: `${fmtNum(top, 2)} kg × ${weakest + 1}` }
}

/** Splits exercises into runs: a superset (linked with linkNext) or a single exercise. */
export function supersetRuns<T extends { linkNext?: boolean }>(items: T[]): number[][] {
  const runs: number[][] = []
  items.forEach((_, i) => {
    if (i > 0 && items[i - 1].linkNext) runs[runs.length - 1].push(i)
    else runs.push([i])
  })
  return runs
}
