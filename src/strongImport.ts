import { parseCsv } from './csv'
import type { SetType, WorkoutSet } from './types'

/**
 * Parses the CSV from Strong's "Export Data".
 * Expected columns (order may vary, extra columns are ignored):
 * Date, Workout Name, Duration, Exercise Name, Set Order, Weight, Reps,
 * Distance, Seconds, Notes, Workout Notes, RPE, (optional) Weight Unit, Distance Unit
 */

export interface ParsedWorkout {
  key: string // stable id, so importing the same file twice doesn't duplicate
  name: string
  start: string
  durationSec: number
  notes?: string
  exercises: { name: string; notes?: string; sets: WorkoutSet[] }[]
}

const num = (s: string | undefined): number | undefined => {
  if (s == null) return undefined
  const t = s.trim().replace(',', '.')
  if (t === '') return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

/** "1h 5m", "45m", "1h", "30s", or plain seconds → seconds */
export function parseDuration(s: string | undefined): number {
  if (!s) return 0
  const t = s.trim()
  if (/^\d+$/.test(t)) return Number(t)
  let total = 0
  for (const [, v, u] of t.matchAll(/(\d+)\s*([hms])/gi)) {
    total += Number(v) * (u.toLowerCase() === 'h' ? 3600 : u.toLowerCase() === 'm' ? 60 : 1)
  }
  return total
}

/** "2023-01-15 18:30:12" → local-time ISO string */
export function parseDate(s: string): string | undefined {
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/)
  if (!m) {
    const d = new Date(s)
    return isNaN(d.getTime()) ? undefined : d.toISOString()
  }
  const [, y, mo, d, h, mi, se] = m
  return new Date(+y, +mo - 1, +d, +h, +mi, +(se ?? 0)).toISOString()
}

// Set-type letters in Strong's "Set Order" column, per app language.
const SET_LETTERS: Record<string, SetType> = {
  W: 'warmup', D: 'drop', F: 'failure', // English
  R: 'warmup', S: 'drop', I: 'failure', // Italian: Riscaldamento, Scalare, Insuccesso
}

function setType(order: string): SetType | null {
  const o = order.trim().toUpperCase()
  if (o === '' || /^\d+$/.test(o)) return 'normal'
  if (SET_LETTERS[o]) return SET_LETTERS[o]
  if (o.length <= 2) return 'normal' // unknown letter from another language: keep the set
  return null // "Rest Timer" / "Timer del riposo" rows → skip
}

// Column names in the languages we've seen. Strong's column order is fixed, so other
// languages fall back to position (see FIXED_ORDER).
const ALIASES: Record<string, string[]> = {
  date: ['date', 'data'],
  workout: ['workout name', "nome dell'allenamento"],
  duration: ['duration', 'durata'],
  exercise: ['exercise name', "nome dell'esercizio"],
  order: ['set order', 'ordine della serie'],
  weight: ['weight', 'peso'],
  reps: ['reps', 'rip.', 'ripetizioni'],
  distance: ['distance', 'distanza'],
  seconds: ['seconds', 'secondi'],
  notes: ['notes', 'note'],
  wNotes: ['workout notes', "note dell'allenamento"],
  rpe: ['rpe'],
  wUnit: ['weight unit', 'unità di peso'],
  dUnit: ['distance unit', 'unità di distanza'],
}
const FIXED_ORDER = ['date', 'workout', 'duration', 'exercise', 'order', 'weight', 'reps', 'distance', 'seconds', 'notes', 'wNotes', 'rpe']

function findColumns(rawHeader: string[], firstRow: string[] | undefined) {
  const header = rawHeader.map((h) => h.trim().toLowerCase().replace(/[’`]/g, "'"))
  const c = Object.fromEntries(Object.entries(ALIASES).map(([k, names]) => [k, header.findIndex((h) => names.includes(h))])) as Record<
    keyof typeof ALIASES,
    number
  >
  // Unknown language: if it has Strong's shape (12+ columns, a date first), use positions.
  if ((c.date < 0 || c.exercise < 0) && header.length >= 12 && firstRow && parseDate(firstRow[0] ?? '')) {
    FIXED_ORDER.forEach((k, i) => (c[k] = i))
  }
  return c
}

export function parseStrongCsv(text: string): { workouts: ParsedWorkout[]; skipped: number } {
  const rows = parseCsv(text)
  if (rows.length < 2) throw new Error('The file is empty.')
  const c = findColumns(rows[0], rows[1])
  if (c.date < 0 || c.exercise < 0) {
    throw new Error("This doesn't look like a Strong export (missing Date or Exercise Name column).")
  }

  const byKey = new Map<string, ParsedWorkout>()
  let skipped = 0

  for (const r of rows.slice(1)) {
    const get = (i: number) => (i >= 0 ? r[i] : undefined)
    const dateRaw = get(c.date) ?? ''
    const start = parseDate(dateRaw)
    const exName = (get(c.exercise) ?? '').trim()
    const type = setType(get(c.order) ?? '')
    if (!start || !exName || !type) {
      skipped++
      continue
    }
    const wName = (get(c.workout) ?? '').trim() || 'Workout'
    const key = `strong:${dateRaw.trim()}:${wName}`

    let w = byKey.get(key)
    if (!w) {
      w = {
        key,
        name: wName,
        start,
        durationSec: parseDuration(get(c.duration)),
        notes: get(c.wNotes)?.trim() || undefined,
        exercises: [],
      }
      byKey.set(key, w)
    }

    // Strong lists sets in order; a new exercise block starts when the name changes.
    let ex = w.exercises[w.exercises.length - 1]
    if (!ex || ex.name !== exName) {
      ex = { name: exName, notes: get(c.notes)?.trim() || undefined, sets: [] }
      w.exercises.push(ex)
    }

    let weight = num(get(c.weight))
    if (weight != null && get(c.wUnit)?.trim().toLowerCase().startsWith('lb')) weight = weight * 0.45359237
    let distance = num(get(c.distance))
    if (distance != null && get(c.dUnit)?.trim().toLowerCase().startsWith('mi')) distance = distance * 1.609344

    const set: WorkoutSet = { type, done: true }
    if (weight != null && weight !== 0) set.weight = Math.round(weight * 100) / 100
    const reps = num(get(c.reps))
    if (reps != null && reps !== 0) set.reps = reps
    if (distance != null && distance !== 0) set.distance = distance
    const secs = num(get(c.seconds))
    if (secs != null && secs !== 0) set.seconds = secs
    const rpe = num(get(c.rpe))
    if (rpe != null && rpe !== 0) set.rpe = rpe
    ex.sets.push(set)
  }

  return { workouts: [...byKey.values()].sort((a, b) => a.start.localeCompare(b.start)), skipped }
}
