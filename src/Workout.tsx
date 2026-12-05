import { useEffect, useState } from 'react'
import { db, uid } from './db'
import { ExercisePicker } from './ExercisePicker'
import { RoutineEditor } from './RoutineEditor'
import { fmtDuration, fmtNum, fmtSet, previousSets, workoutVolume } from './stats'
import type { Routine, SetType, Workout, WorkoutSet } from './types'
import { Icon, Sheet, toast, useLive } from './ui'

export const newWorkout = (name = 'Workout', routine?: Routine): Workout => ({
  id: uid(),
  name,
  start: new Date().toISOString(),
  durationSec: 0,
  source: 'app',
  exercises: (routine?.exercises ?? []).map((r) => ({
    exerciseId: r.exerciseId,
    sets: Array.from({ length: Math.max(1, r.sets) }, () => ({ type: 'normal' as SetType, done: false })),
  })),
})

const defaultName = () => {
  const h = new Date().getHours()
  return h < 11 ? 'Morning workout' : h < 17 ? 'Afternoon workout' : 'Evening workout'
}

/* ---------- Start tab ---------- */

export function WorkoutTab(props: { active: boolean; onStart: (w: Workout) => void; onResume: () => void }) {
  const routines = (useLive(() => db.routines.toArray()) ?? []).sort((a, b) => a.name.localeCompare(b.name))
  const exercises = useLive(() => db.exercises.toArray()) ?? []
  const name = (id: string) => exercises.find((e) => e.id === id)?.name ?? '?'
  const [editing, setEditing] = useState<Routine | 'new'>()

  return (
    <div className="screen">
      <div className="title">Workout</div>
      {props.active ? (
        <button className="btn btn-primary" onClick={props.onResume}>Resume current workout</button>
      ) : (
        <button className="btn btn-primary" onClick={() => props.onStart(newWorkout(defaultName()))}>Start an empty workout</button>
      )}

      <div className="row between" style={{ marginTop: 30, marginBottom: 4 }}>
        <div className="h2" style={{ margin: 0 }}>Routines</div>
        <button className="link small" onClick={() => setEditing('new')}>New</button>
      </div>
      {routines.length === 0 && (
        <div className="mut small">No routines yet. Tap New, or save one from a past workout in History.</div>
      )}
      {routines.map((r) => (
        <div key={r.id} className="list-item row" style={{ gap: 12, alignItems: 'flex-start' }}>
          <button className="grow" style={{ textAlign: 'left' }} onClick={() => setEditing(r)}>
            <div className="strong">{r.name}</div>
            <div className="mut small" style={{ marginTop: 3 }}>
              {r.exercises.map((e) => `${e.sets} × ${name(e.exerciseId)}`).join(', ')}
            </div>
          </button>
          <button
            className="pill btn-soft"
            style={{ flex: 'none', fontSize: 14 }}
            onClick={() => (props.active ? toast('Finish your current workout first') : props.onStart(newWorkout(r.name, r)))}
          >
            Start
          </button>
        </div>
      ))}
      {editing && <RoutineEditor routine={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

/* ---------- Active workout ---------- */

const nextType: Record<SetType, SetType> = { normal: 'warmup', warmup: 'drop', drop: 'failure', failure: 'normal' }
const typeLabel = (t: SetType, n: number) => (t === 'warmup' ? 'W' : t === 'drop' ? 'D' : t === 'failure' ? 'F' : String(n))

export function ActiveWorkout(props: {
  workout: Workout
  onChange: (w: Workout) => void
  onClose: () => void
  onDone: () => void
}) {
  const w = props.workout
  const [now, setNow] = useState(Date.now())
  const [picking, setPicking] = useState(false)
  const history = useLive(() => db.workouts.toArray()) ?? []
  const exercises = useLive(() => db.exercises.toArray()) ?? []
  const exName = (id: string) => exercises.find((e) => e.id === id)?.name ?? '?'

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const update = (fn: (w: Workout) => void) => {
    const copy: Workout = structuredClone(w)
    fn(copy)
    props.onChange(copy)
  }
  const setField = (ei: number, si: number, field: 'weight' | 'reps', raw: string) =>
    update((c) => {
      const v = raw.replace(',', '.')
      const s = c.exercises[ei].sets[si]
      s[field] = v === '' || isNaN(Number(v)) ? undefined : Number(v)
    })

  const toggleDone = (ei: number, si: number, prev?: WorkoutSet) =>
    update((c) => {
      const s = c.exercises[ei].sets[si]
      if (!s.done) {
        // Like you'd expect: empty fields take the value shown from last time.
        if (s.weight == null && prev?.weight != null) s.weight = prev.weight
        if (s.reps == null && prev?.reps != null) s.reps = prev.reps
        if (s.weight == null && s.reps == null && s.seconds == null && s.distance == null) {
          toast('Enter weight or reps first')
          return
        }
      }
      s.done = !s.done
    })

  async function finish() {
    const cleaned: Workout = {
      ...w,
      durationSec: Math.round((Date.now() - new Date(w.start).getTime()) / 1000),
      exercises: w.exercises
        .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
        .filter((e) => e.sets.length > 0),
    }
    if (cleaned.exercises.length === 0) {
      if (confirm('No completed sets. Discard this workout?')) props.onDone()
      return
    }
    const undone = w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0)
    if (undone > 0 && !confirm(`${undone} unticked set(s) will be removed. Finish workout?`)) return
    await db.workouts.put(cleaned)
    toast(`Saved · ${fmtNum(workoutVolume(cleaned), 0)} kg lifted`)
    props.onDone()
  }

  const elapsed = Math.max(0, (now - new Date(w.start).getTime()) / 1000)

  return (
    <>
      <Sheet
        title={fmtDuration(elapsed)}
        left={<button className="link" onClick={props.onClose}>Hide</button>}
        right={<button className="pill btn-green" onClick={finish}>Finish</button>}
      >
        <input
          className="field"
          style={{ fontSize: 22, fontWeight: 700, background: 'transparent', padding: '0 0 4px' }}
          value={w.name}
          onChange={(e) => update((c) => void (c.name = e.target.value))}
        />
        <div className="mut small" style={{ marginBottom: 14 }}>
          {fmtNum(workoutVolume(w), 0)} kg · {w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)} sets done
        </div>

        {w.exercises.map((e, ei) => {
          const prev = previousSets(history, e.exerciseId, w.start)
          return (
            <div key={ei} className="block">
              <div className="row between">
                <div className="ex-name">{exName(e.exerciseId)}</div>
                <button
                  className="mut small"
                  onClick={() => confirm('Remove this exercise?') && update((c) => void c.exercises.splice(ei, 1))}
                >
                  Remove
                </button>
              </div>
              <div className="sets-head">
                <span>Set</span><span>Previous</span><span>kg</span><span>Reps</span><span>✓</span>
              </div>
              {e.sets.map((s, si) => {
                const p = prev[si]
                return (
                  <div key={si} className={`set-row${s.done ? ' done' : ''}`}>
                    <button
                      className={`num ${s.type}`}
                      title="Tap to change set type"
                      onClick={() => update((c) => void (c.exercises[ei].sets[si].type = nextType[s.type]))}
                    >
                      {typeLabel(s.type, e.sets.slice(0, si + 1).filter((x) => x.type === 'normal').length)}
                    </button>
                    <span className="prev">{p ? fmtSet(p) : '–'}</span>
                    <input
                      inputMode="decimal"
                      placeholder={p?.weight != null ? String(p.weight) : ''}
                      value={s.weight ?? ''}
                      onChange={(ev) => setField(ei, si, 'weight', ev.target.value)}
                    />
                    <input
                      inputMode="numeric"
                      placeholder={p?.reps != null ? String(p.reps) : ''}
                      value={s.reps ?? ''}
                      onChange={(ev) => setField(ei, si, 'reps', ev.target.value)}
                    />
                    <button className={`check${s.done ? ' on' : ''}`} onClick={() => toggleDone(ei, si, p)} aria-label="Complete set">
                      {Icon.check}
                    </button>
                  </div>
                )
              })}
              <div className="row" style={{ gap: 6 }}>
                <button
                  className="add-set grow"
                  onClick={() => update((c) => void c.exercises[ei].sets.push({ type: 'normal', done: false }))}
                >
                  + Add set
                </button>
                {e.sets.length > 0 && (
                  <button
                    className="add-set"
                    style={{ width: 'auto', padding: '7px 12px', color: 'var(--mut)' }}
                    onClick={() => update((c) => void c.exercises[ei].sets.pop())}
                  >
                    − Set
                  </button>
                )}
              </div>
            </div>
          )
        })}

        <button className="btn btn-soft" style={{ marginTop: 12 }} onClick={() => setPicking(true)}>Add exercise</button>
        <button
          className="btn btn-danger"
          style={{ marginTop: 8 }}
          onClick={() => confirm('Cancel and discard this workout?') && props.onDone()}
        >
          Cancel workout
        </button>
      </Sheet>
      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false)
            update((c) => void c.exercises.push({ exerciseId: ex.id, sets: [{ type: 'normal', done: false }] }))
          }}
        />
      )}
    </>
  )
}
