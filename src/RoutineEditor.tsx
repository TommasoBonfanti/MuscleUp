import { useState } from 'react'
import { db, uid } from './db'
import { ExercisePicker } from './ExercisePicker'
import type { Routine } from './types'
import { Sheet, toast, useLive } from './ui'

/** Create or edit a routine without starting a workout. */
export function RoutineEditor(props: { routine?: Routine; onClose: () => void }) {
  const [r, setR] = useState<Routine>(() => structuredClone(props.routine ?? { id: uid(), name: '', exercises: [] }))
  const [picking, setPicking] = useState(false)
  const exercises = useLive(() => db.exercises.toArray()) ?? []
  const name = (id: string) => exercises.find((e) => e.id === id)?.name ?? '?'

  const edit = (fn: (c: Routine) => void) =>
    setR((prev) => {
      const c = structuredClone(prev)
      fn(c)
      return c
    })

  async function save() {
    if (!r.name.trim()) return toast('Give the routine a name')
    if (!r.exercises.length) return toast('Add at least one exercise')
    await db.routines.put({ ...r, name: r.name.trim() })
    toast('Routine saved')
    props.onClose()
  }

  async function del() {
    if (!confirm(`Delete routine “${r.name}”?`)) return
    await db.routines.delete(r.id)
    props.onClose()
  }

  return (
    <>
      <Sheet
        title={props.routine ? 'Edit routine' : 'New routine'}
        left={<button className="link" onClick={props.onClose}>Cancel</button>}
        right={<button className="pill btn-primary" onClick={save}>Save</button>}
      >
        <input
          className="field"
          style={{ fontSize: 20, fontWeight: 700 }}
          placeholder="Routine name, e.g. Push day"
          value={r.name}
          onChange={(e) => edit((c) => void (c.name = e.target.value))}
          autoFocus={!props.routine}
        />

        <div style={{ marginTop: 14 }}>
          {r.exercises.map((e, i) => (
            <div key={`${e.exerciseId}-${i}`} className={`block row${e.linkNext || r.exercises[i - 1]?.linkNext ? ' ss-row' : ''}`} style={{ gap: 10, paddingBottom: 14, marginBottom: 0 }}>
              <div className="col-arrows">
                <button aria-label="Move up" disabled={i === 0} onClick={() => edit((c) => c.exercises.splice(i - 1, 0, ...c.exercises.splice(i, 1)))}>▲</button>
                <button
                  aria-label="Move down"
                  disabled={i === r.exercises.length - 1}
                  onClick={() => edit((c) => c.exercises.splice(i + 1, 0, ...c.exercises.splice(i, 1)))}
                >
                  ▼
                </button>
              </div>
              <div className="grow">
                <div className="strong">{name(e.exerciseId)}</div>
                <div className="row" style={{ marginTop: 6, gap: 10 }}>
                  <button className="stepper" aria-label="Fewer sets" onClick={() => edit((c) => void (c.exercises[i].sets = Math.max(1, e.sets - 1)))}>−</button>
                  <span style={{ minWidth: 52, textAlign: 'center', fontWeight: 600 }}>{e.sets} {e.sets === 1 ? 'set' : 'sets'}</span>
                  <button className="stepper" aria-label="More sets" onClick={() => edit((c) => void (c.exercises[i].sets = Math.min(20, e.sets + 1)))}>+</button>
                </div>
              </div>
              <div className="col" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
                <button className="mut small" onClick={() => edit((c) => void c.exercises.splice(i, 1))}>Remove</button>
                {i < r.exercises.length - 1 && (
                  <button className={`small ${e.linkNext ? 'link' : 'mut'}`} onClick={() => edit((c) => void (c.exercises[i].linkNext = !e.linkNext))}>
                    {e.linkNext ? 'Unlink' : 'Superset'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <button className="btn btn-soft" style={{ marginTop: 16 }} onClick={() => setPicking(true)}>Add exercise</button>
        {props.routine && (
          <button className="btn btn-danger" style={{ marginTop: 8 }} onClick={del}>Delete routine</button>
        )}
      </Sheet>
      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false)
            edit((c) => void c.exercises.push({ exerciseId: ex.id, sets: 3 }))
          }}
        />
      )}
    </>
  )
}
