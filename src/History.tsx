import { useState } from 'react'
import { db, uid } from './db'
import { e1rm, fmtDuration, fmtNum, fmtSet, workoutVolume } from './stats'
import type { Exercise, Workout } from './types'
import { Sheet, fmtDate, toast, useLive } from './ui'

const PAGE = 40

export function HistoryTab() {
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<Workout>()
  const workouts = useLive(() => db.workouts.orderBy('start').reverse().limit(limit).toArray(), [limit]) ?? []
  const total = useLive(() => db.workouts.count()) ?? 0
  const exercises = useLive(() => db.exercises.toArray()) ?? []
  const exMap = new Map(exercises.map((e) => [e.id, e]))

  let lastMonth = ''
  return (
    <div className="screen">
      <div className="title">History</div>
      {total === 0 && <div className="mut">No workouts yet. Finish one, or import your Strong data from Profile.</div>}
      {workouts.map((w) => {
        const month = fmtDate(w.start, { month: 'long', year: 'numeric' })
        const header = month !== lastMonth ? (lastMonth = month) : null
        return (
          <div key={w.id}>
            {header && <div className="mut small" style={{ fontWeight: 600, margin: '16px 0 8px', textTransform: 'uppercase' }}>{header}</div>}
            <button className="list-item" onClick={() => setOpen(w)}>
              <div style={{ fontWeight: 600, fontSize: 17 }}>{w.name}</div>
              <div className="mut small" style={{ margin: '2px 0 8px' }}>
                {fmtDate(w.start)} · {fmtDuration(w.durationSec)} · {fmtNum(workoutVolume(w), 0)} kg
              </div>
              {w.exercises.slice(0, 6).map((e, i) => (
                <div key={i} className="small row between">
                  <span>{e.sets.length} × {exMap.get(e.exerciseId)?.name ?? '?'}</span>
                </div>
              ))}
              {w.exercises.length > 6 && <div className="mut small">+ {w.exercises.length - 6} more</div>}
            </button>
          </div>
        )
      })}
      {workouts.length < total && (
        <button className="btn btn-soft" onClick={() => setLimit(limit + PAGE)}>Show more</button>
      )}
      {open && <WorkoutDetail w={open} exMap={exMap} onClose={() => setOpen(undefined)} />}
    </div>
  )
}

function WorkoutDetail(props: { w: Workout; exMap: Map<string, Exercise>; onClose: () => void }) {
  const { w, exMap } = props
  async function saveRoutine() {
    const name = prompt('Routine name', w.name)
    if (!name) return
    await db.routines.add({
      id: uid(),
      name,
      exercises: w.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.filter((s) => s.type !== 'warmup').length || 1 })),
    })
    toast('Routine saved')
  }
  async function del() {
    if (!confirm('Delete this workout? This cannot be undone.')) return
    await db.workouts.delete(w.id)
    props.onClose()
  }
  return (
    <Sheet title={w.name} left={<button className="link" onClick={props.onClose}>Close</button>}>
      <div className="mut small" style={{ marginBottom: 12 }}>
        {fmtDate(w.start)} · {new Date(w.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ·{' '}
        {fmtDuration(w.durationSec)} · {fmtNum(workoutVolume(w), 0)} kg
      </div>
      {w.notes && <div className="banner">{w.notes}</div>}
      {w.exercises.map((e, i) => (
        <div key={i} className="card">
          <div className="ex-name" style={{ marginBottom: 6 }}>{exMap.get(e.exerciseId)?.name ?? '?'}</div>
          {e.notes && <div className="mut small" style={{ marginBottom: 6 }}>{e.notes}</div>}
          {e.sets.map((s, j) => (
            <div key={j} className="row between small" style={{ padding: '3px 0' }}>
              <span>
                <span className="mut" style={{ display: 'inline-block', width: 22 }}>
                  {s.type === 'warmup' ? 'W' : s.type === 'drop' ? 'D' : s.type === 'failure' ? 'F' : j + 1}
                </span>
                {fmtSet(s)}{s.rpe ? ` @ ${s.rpe}` : ''}
              </span>
              {e1rm(s.weight, s.reps) > 0 && <span className="mut">{fmtNum(e1rm(s.weight, s.reps))} 1RM</span>}
            </div>
          ))}
        </div>
      ))}
      <button className="btn btn-soft" style={{ marginTop: 12 }} onClick={saveRoutine}>Save as routine</button>
      <button className="btn btn-danger" style={{ marginTop: 8 }} onClick={del}>Delete workout</button>
    </Sheet>
  )
}
