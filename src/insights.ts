import { GROUP_OF, exerciseInfo, type Group } from './exerciseInfo'
import { LOCALE } from './stats'
import type { Exercise, Workout } from './types'

const WEEK = 7 * 864e5
const hard = (w: Workout, exerciseId: string) =>
  w.exercises.filter((e) => e.exerciseId === exerciseId).reduce((n, e) => n + e.sets.filter((s) => s.done && s.type !== 'warmup').length, 0)

/** Groups that count toward weekly-sets analysis (cardio and mobility left out). */
export const MUSCLE_GROUPS: Group[] = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core']

/**
 * Average hard (non-warm-up) sets per week for each muscle group over the last `weeks` weeks.
 * A set counts fully for the muscles an exercise mainly trains and half for the ones that help,
 * the usual way of counting "sets per muscle". Also: on how many days a week each group was trained.
 */
export function weeklyMuscleSets(workouts: Workout[], nameOf: (id: string) => string, weeks = 4, now = Date.now()) {
  const since = now - weeks * WEEK
  const sets = new Map<Group, number>()
  const days = new Map<Group, Set<string>>()
  for (const w of workouts) {
    if (new Date(w.start).getTime() < since) continue
    const day = w.start.slice(0, 10)
    for (const id of new Set(w.exercises.map((e) => e.exerciseId))) {
      const n = hard(w, id)
      if (!n) continue
      const info = exerciseInfo(nameOf(id))
      const share = new Map<Group, number>()
      for (const m of info.secondary) share.set(GROUP_OF[m], 0.5)
      for (const m of info.primary) share.set(GROUP_OF[m], 1)
      for (const [g, f] of share) {
        sets.set(g, (sets.get(g) ?? 0) + n * f)
        if (f === 1) days.set(g, (days.get(g) ?? new Set()).add(day))
      }
    }
  }
  return MUSCLE_GROUPS.map((group) => ({ group, sets: (sets.get(group) ?? 0) / weeks, freq: (days.get(group)?.size ?? 0) / weeks }))
}

/** Workouts per calendar month, oldest first, for the last `months` months. */
export function workoutsPerMonth(workouts: Workout[], months: number, now = new Date()) {
  const out: { v: number; mark?: string; title: string }[] = []
  for (let i = months - 1; i >= 0; i--) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const v = workouts.filter((w) => {
      const d = new Date(w.start)
      return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth()
    }).length
    out.push({
      v,
      mark: m.getMonth() === 0 ? String(m.getFullYear()) : undefined,
      title: `${m.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })}: ${v}`,
    })
  }
  return out
}

const mondayOf = (d: Date) => {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7))
  return m.getTime()
}

/** Weeks in a row with at least one workout (this week counts if you've trained, but doesn't break it if not yet). */
export function weekStreak(workouts: Workout[], now = new Date()) {
  const weeks = new Set(workouts.map((w) => mondayOf(new Date(w.start))))
  let wk = mondayOf(now)
  if (!weeks.has(wk)) wk -= WEEK
  let n = 0
  // Step back a week at a time (date maths, so daylight-saving changes don't matter).
  for (let d = new Date(wk); weeks.has(mondayOf(d)); d.setDate(d.getDate() - 7)) n++
  return n
}

export function perWeek(workouts: Workout[], weeks: number, now = Date.now()) {
  return workouts.filter((w) => new Date(w.start).getTime() >= now - weeks * WEEK).length / weeks
}

export type RecordEvent = { date: string; exerciseId: string; weight: number; reps: number; previous: number }

/** New heaviest-weight records (the first time an exercise was done doesn't count), newest first. */
export function recentRecords(workouts: Workout[], limit = 8): RecordEvent[] {
  const best = new Map<string, number>()
  const out: RecordEvent[] = []
  for (const w of [...workouts].sort((a, b) => a.start.localeCompare(b.start))) {
    for (const e of w.exercises) {
      const sets = e.sets.filter((s) => s.done && s.type !== 'warmup' && (s.weight ?? 0) > 0)
      if (!sets.length) continue
      const top = sets.reduce((a, s) => ((s.weight ?? 0) > (a.weight ?? 0) || ((s.weight ?? 0) === a.weight && (s.reps ?? 0) > (a.reps ?? 0)) ? s : a))
      const prev = best.get(e.exerciseId)
      if (prev != null && top.weight! > prev) out.push({ date: w.start, exerciseId: e.exerciseId, weight: top.weight!, reps: top.reps ?? 0, previous: prev })
      if (prev == null || top.weight! > prev) best.set(e.exerciseId, top.weight!)
    }
  }
  return out.reverse().slice(0, limit)
}

/** Default key lifts: your most-used bench press, pull-up, squat and dip. */
const KEY_PATTERNS = [/^bench press\b/i, /^pull ?ups?\b(?!.*assist)/i, /^(back )?squat\b/i, /^(chest |parallel bar )?dips?\b/i]
export function defaultKeyLifts(workouts: Workout[], exercises: Exercise[]) {
  const uses = new Map<string, number>()
  for (const w of workouts) for (const e of w.exercises) uses.set(e.exerciseId, (uses.get(e.exerciseId) ?? 0) + 1)
  return KEY_PATTERNS.map((re) =>
    exercises
      .filter((e) => re.test(e.name) && uses.has(e.id))
      .sort((a, b) => uses.get(b.id)! - uses.get(a.id)!)[0]?.id
  ).filter((id): id is string => !!id)
}
