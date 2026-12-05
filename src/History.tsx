import { useState } from 'react'
import { db, uid } from './db'
import { LOCALE, fmtLength, fmtNum, fmtSet, workoutVolume } from './stats'
import type { Exercise, Workout } from './types'
import { Icon, Sheet, fmtDate, toast, useLive } from './ui'
import { EditWorkout } from './Workout'

const PAGE = 40

export function HistoryTab() {
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<Workout>()
  const [calendar, setCalendar] = useState(false)
  const workouts = useLive(() => db.workouts.orderBy('start').reverse().limit(limit).toArray(), [limit]) ?? []
  const total = useLive(() => db.workouts.count()) ?? 0
  const exercises = useLive(() => db.exercises.toArray()) ?? []
  const exMap = new Map(exercises.map((e) => [e.id, e]))

  let lastMonth = ''
  return (
    <div className="screen">
      <div className="head">
        <div className="title">History</div>
        <button className="icon-btn" aria-label="Calendar" onClick={() => setCalendar(true)}>{Icon.calendar}</button>
      </div>
      {total === 0 && <div className="mut">No workouts yet. Finish one, or import your Strong data in Profile → Settings.</div>}
      {workouts.map((w) => {
        const month = fmtDate(w.start, { month: 'long', year: 'numeric' })
        const header = month !== lastMonth ? (lastMonth = month) : null
        return (
          <div key={w.id}>
            {header && <div className="h2" style={{ marginTop: 22, marginBottom: 2 }}>{header}</div>}
            <WorkoutRow w={w} exMap={exMap} onOpen={() => setOpen(w)} />
          </div>
        )
      })}
      {workouts.length < total && (
        <button className="btn btn-soft" style={{ marginTop: 16 }} onClick={() => setLimit(limit + PAGE)}>Show more</button>
      )}
      {calendar && <Calendar exMap={exMap} onClose={() => setCalendar(false)} />}
      {open && <WorkoutDetail w={open} exMap={exMap} onClose={() => setOpen(undefined)} />}
    </div>
  )
}

// Names that say nothing about the workout ("Evening workout", Strong's "Allenamento serale", ...).
const GENERIC = /^((morning|afternoon|evening|night|lunch)? ?workout|allenamento( (del |di )?(mattino|mattina|pomeridiano|serale|notturno|pranzo))?)$/i
const shortName = (name: string) => name.replace(/\s*\(.*\)\s*$/, '')

/** The workout's own name, or its main exercises when the name is a generic one. */
export function workoutTitle(w: Workout, exMap: Map<string, Exercise>) {
  if (!GENERIC.test(w.name.trim())) return w.name
  const names = [...new Set(w.exercises.map((e) => shortName(exMap.get(e.exerciseId)?.name ?? '')))].filter(Boolean)
  return names.length ? names.slice(0, 3).join(' · ') + (names.length > 3 ? ` +${names.length - 3}` : '') : w.name
}

function WorkoutRow({ w, exMap, onOpen }: { w: Workout; exMap: Map<string, Exercise>; onOpen: () => void }) {
  const sets = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== 'warmup').length, 0)
  return (
    <button className="list-item" onClick={onOpen}>
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{workoutTitle(w, exMap)}</span>
        <span className="mut small" style={{ flex: 'none' }}>{fmtDate(w.start, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
      </div>
      <div className="mut small" style={{ marginTop: 3 }}>
        {fmtLength(w.durationSec)} · {sets} sets · {fmtNum(workoutVolume(w), 0)} kg
      </div>
    </button>
  )
}

/* ---------- Calendar ---------- */

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
// Monday first; 1 Jan 2024 was a Monday. Letters follow the phone's language.
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOCALE, { weekday: 'narrow' }))

function Calendar(props: { exMap: Map<string, Exercise>; onClose: () => void }) {
  const all = useLive(() => db.workouts.orderBy('start').toArray()) ?? []
  const today = new Date()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [picked, setPicked] = useState<string>()
  const [open, setOpen] = useState<Workout>()

  const byDay = new Map<string, Workout[]>()
  for (const w of all) {
    const k = dayKey(new Date(w.start))
    byDay.set(k, [...(byDay.get(k) ?? []), w])
  }
  const first = all[0] ? new Date(all[0].start) : today
  const canBack = month > new Date(first.getFullYear(), first.getMonth(), 1)
  const canForward = month < new Date(today.getFullYear(), today.getMonth(), 1)
  const go = (n: number) => {
    setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))
    setPicked(undefined)
  }

  const lead = (month.getDay() + 6) % 7 // Monday first
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const inMonth = all.filter((w) => {
    const d = new Date(w.start)
    return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth()
  })
  const inYear = all.filter((w) => new Date(w.start).getFullYear() === month.getFullYear()).length
  const listed = picked ? byDay.get(picked) ?? [] : [...inMonth].reverse()

  return (
    <Sheet title="Calendar" left={<button className="link" onClick={props.onClose}>Close</button>}>
      <div className="row between" style={{ marginBottom: 14 }}>
        <button className="icon-btn" aria-label="Previous month" disabled={!canBack} style={{ opacity: canBack ? 1 : 0.25 }} onClick={() => go(-1)}>{Icon.left}</button>
        <div style={{ textAlign: 'center' }}>
          <div className="strong" style={{ fontSize: 18 }}>{month.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })}</div>
          <div className="mut small">{inMonth.length} workout{inMonth.length === 1 ? '' : 's'} · {inYear} in {month.getFullYear()}</div>
        </div>
        <button className="icon-btn" aria-label="Next month" disabled={!canForward} style={{ opacity: canForward ? 1 : 0.25 }} onClick={() => go(1)}>{Icon.right}</button>
      </div>
      <div className="cal">
        {WEEKDAYS.map((d, i) => <div key={i} className="wd">{d}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = new Date(month.getFullYear(), month.getMonth(), i + 1)
          const k = dayKey(d)
          const on = byDay.has(k)
          const cls = ['d', on && 'on', k === dayKey(today) && 'today', k === picked && 'sel', d > today && 'off'].filter(Boolean).join(' ')
          return (
            <button key={k} className={cls} disabled={!on} onClick={() => setPicked(picked === k ? undefined : k)}>
              {i + 1}
            </button>
          )
        })}
      </div>
      <div className="h2">{picked ? fmtDate(byDay.get(picked)![0].start, { weekday: 'long', day: 'numeric', month: 'long' }) : 'This month'}</div>
      {listed.length === 0 && <div className="mut small">No workouts this month.</div>}
      {listed.map((w) => <WorkoutRow key={w.id} w={w} exMap={props.exMap} onOpen={() => setOpen(w)} />)}
      {open && <WorkoutDetail w={open} exMap={props.exMap} onClose={() => setOpen(undefined)} />}
    </Sheet>
  )
}

/* ---------- One workout ---------- */

function WorkoutDetail(props: { w: Workout; exMap: Map<string, Exercise>; onClose: () => void }) {
  const { exMap } = props
  const w = useLive(() => db.workouts.get(props.w.id), [props.w.id]) ?? props.w // shows edits right away
  const [editing, setEditing] = useState(false)
  async function saveRoutine() {
    const name = prompt('Routine name', w.name)
    if (!name) return
    await db.routines.add({
      id: uid(),
      name,
      exercises: w.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: e.sets.filter((s) => s.type !== 'warmup').length || 1,
        linkNext: e.linkNext,
      })),
    })
    toast('Routine saved')
  }
  async function del() {
    if (!confirm('Delete this workout? This cannot be undone.')) return
    await db.workouts.delete(w.id)
    props.onClose()
  }
  return (
    <>
    <Sheet
      title={workoutTitle(w, exMap)}
      left={<button className="link" onClick={props.onClose}>Close</button>}
      right={<button className="link" onClick={() => setEditing(true)}>Edit</button>}
    >
      <div className="stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 18 }}>
        <div><div className="v" style={{ fontSize: 17 }}>{fmtDate(w.start, { day: 'numeric', month: 'short' })}</div><div className="k">{new Date(w.start).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}</div></div>
        <div><div className="v" style={{ fontSize: 17 }}>{fmtLength(w.durationSec)}</div><div className="k">Duration</div></div>
        <div><div className="v" style={{ fontSize: 17 }}>{fmtNum(workoutVolume(w), 0)} kg</div><div className="k">Volume</div></div>
      </div>
      {w.notes && <div className="banner">{w.notes}</div>}
      {w.exercises.map((e, i) => (
        <div key={i} className={`block${e.linkNext || w.exercises[i - 1]?.linkNext ? ' ss-row' : ''}`}>
          {e.linkNext && !w.exercises[i - 1]?.linkNext && <div className="ss-label" style={{ padding: '0 0 4px' }}>Superset</div>}
          <div className="strong" style={{ marginBottom: 6 }}>{exMap.get(e.exerciseId)?.name ?? '?'}</div>
          {e.notes && <div className="mut small" style={{ marginBottom: 6 }}>{e.notes}</div>}
          {e.sets.map((s, j) => (
            <div key={j} className="row small" style={{ padding: '2px 0' }}>
              <span className="mut" style={{ width: 22 }}>
                {s.type === 'warmup' ? 'W' : s.type === 'drop' ? 'D' : s.type === 'failure' ? 'F' : j + 1}
              </span>
              <span>{fmtSet(s)}{s.rpe ? ` @ ${s.rpe}` : ''}</span>
            </div>
          ))}
        </div>
      ))}
      <button className="btn btn-soft" style={{ marginTop: 8 }} onClick={saveRoutine}>Save as routine</button>
      <button className="btn btn-danger" onClick={del}>Delete workout</button>
    </Sheet>
    {editing && <EditWorkout workout={w} onClose={() => setEditing(false)} />}
    </>
  )
}
