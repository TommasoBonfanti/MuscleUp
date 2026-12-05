import { useEffect, useState } from 'react'
import { db, uid } from './db'
import { ExercisePicker } from './ExercisePicker'
import { RoutineEditor } from './RoutineEditor'
import { fmtDuration, fmtNum, fmtSet, nextTarget, previousSets, supersetRuns, workoutVolume } from './stats'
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
    linkNext: r.linkNext,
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

/* ---------- Active workout (and editing a past one) ---------- */

const nextType: Record<SetType, SetType> = { normal: 'warmup', warmup: 'drop', drop: 'failure', failure: 'normal' }
const typeLabel = (t: SetType, n: number) => (t === 'warmup' ? 'W' : t === 'drop' ? 'D' : t === 'failure' ? 'F' : String(n))

// <input type="datetime-local"> works in local time without a zone.
const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

/** Last session's best working set: the heaviest, and the most reps at that weight. */
function lastSummary(prev: WorkoutSet[]) {
  const work = prev.filter((s) => s.type !== 'warmup')
  const top = Math.max(0, ...work.map((s) => s.weight ?? 0))
  const reps = Math.max(0, ...work.filter((s) => (s.weight ?? 0) === top).map((s) => s.reps ?? 0))
  return top ? `${fmtNum(top, 2)} kg × ${reps}` : `${reps} reps`
}

/** Opens a finished workout for changes; saves over the original. */
export function EditWorkout(props: { workout: Workout; onClose: () => void }) {
  const [w, setW] = useState<Workout>(() => structuredClone(props.workout))
  return <ActiveWorkout workout={w} edit onChange={setW} onClose={props.onClose} onDone={props.onClose} />
}

export function ActiveWorkout(props: {
  workout: Workout
  edit?: boolean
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
    if (props.edit) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [props.edit])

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

  /** Puts the suggested target into this exercise's empty, unticked working sets. */
  const useTarget = (ei: number, t: { weight?: number; reps: number }) =>
    update((c) => {
      for (const s of c.exercises[ei].sets) {
        if (s.done || s.type === 'warmup') continue
        if (s.weight == null && t.weight != null) s.weight = t.weight
        if (s.reps == null) s.reps = t.reps
      }
    })

  async function finish() {
    const cleaned: Workout = {
      ...w,
      durationSec: props.edit ? w.durationSec : Math.round((Date.now() - new Date(w.start).getTime()) / 1000),
      exercises: w.exercises
        .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
        .filter((e) => e.sets.length > 0),
    }
    if (cleaned.exercises.length === 0) {
      if (props.edit) return toast('A workout needs at least one ticked set. To remove it, use Delete.')
      if (confirm('No completed sets. Discard this workout?')) props.onDone()
      return
    }
    const undone = w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0)
    if (undone > 0 && !confirm(`${undone} unticked set(s) will be removed. ${props.edit ? 'Save changes' : 'Finish workout'}?`)) return
    await db.workouts.put(cleaned)
    toast(props.edit ? 'Changes saved' : `Saved · ${fmtNum(workoutVolume(cleaned), 0)} kg lifted`)
    props.onDone()
  }

  const elapsed = Math.max(0, (now - new Date(w.start).getTime()) / 1000)

  const renderExercise = (ei: number) => {
    const e = w.exercises[ei]
    const prev = previousSets(history, e.exerciseId, w.start)
    const target = nextTarget(prev)
    const isLast = ei === w.exercises.length - 1
    return (
      <div key={ei} className="ex">
        <div className="row between">
          <div className="ex-name">{exName(e.exerciseId)}</div>
          <div className="row" style={{ gap: 14 }}>
            {!isLast && (
              <button className="mut small" onClick={() => update((c) => void (c.exercises[ei].linkNext = !e.linkNext))}>
                {e.linkNext ? 'Unlink' : 'Superset'}
              </button>
            )}
            <button className="mut small" onClick={() => confirm('Remove this exercise?') && update((c) => void c.exercises.splice(ei, 1))}>
              Remove
            </button>
          </div>
        </div>
        {target && !props.edit && (
          <button className="target" onClick={() => useTarget(ei, target)}>
            Next: <b>{target.text}</b>
            <span className="mut"> · last time {lastSummary(prev)}</span>
          </button>
        )}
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
          <button className="add-set grow" onClick={() => update((c) => void c.exercises[ei].sets.push({ type: 'normal', done: false }))}>
            + Add set
          </button>
          {e.sets.length > 0 && (
            <button
              className="add-set"
              style={{ width: 'auto', padding: '8px 12px', color: 'var(--mut)' }}
              onClick={() => update((c) => void c.exercises[ei].sets.pop())}
            >
              − Set
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <Sheet
        title={props.edit ? 'Edit workout' : fmtDuration(elapsed)}
        left={<button className="link" onClick={props.onClose}>{props.edit ? 'Cancel' : 'Hide'}</button>}
        right={
          <button className={`pill ${props.edit ? 'btn-primary' : 'btn-green'}`} onClick={finish}>
            {props.edit ? 'Save' : 'Finish'}
          </button>
        }
      >
        <input
          className="field"
          style={{ fontSize: 22, fontWeight: 700, background: 'transparent', padding: '0 0 4px' }}
          value={w.name}
          onChange={(e) => update((c) => void (c.name = e.target.value))}
        />
        {props.edit ? (
          <div className="row" style={{ gap: 10, margin: '6px 0 18px' }}>
            <label className="grow small mut">
              Started
              <input
                className="field"
                type="datetime-local"
                style={{ marginTop: 4 }}
                value={toLocalInput(w.start)}
                onChange={(e) => e.target.value && update((c) => void (c.start = new Date(e.target.value).toISOString()))}
              />
            </label>
            <label className="small mut" style={{ width: 96 }}>
              Minutes
              <input
                className="field"
                inputMode="numeric"
                style={{ marginTop: 4 }}
                value={Math.round(w.durationSec / 60) || ''}
                onChange={(e) => update((c) => void (c.durationSec = (parseInt(e.target.value) || 0) * 60))}
              />
            </label>
          </div>
        ) : (
          <div className="mut small" style={{ marginBottom: 14 }}>
            {fmtNum(workoutVolume(w), 0)} kg · {w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)} sets done
          </div>
        )}

        {supersetRuns(w.exercises).map((run) =>
          run.length > 1 ? (
            <div key={run[0]} className="superset">
              <div className="ss-label">Superset · alternate sets</div>
              {run.map(renderExercise)}
            </div>
          ) : (
            renderExercise(run[0])
          )
        )}

        <button className="btn btn-soft" style={{ marginTop: 12 }} onClick={() => setPicking(true)}>Add exercise</button>
        {!props.edit && (
          <button className="btn btn-danger" onClick={() => confirm('Cancel and discard this workout?') && props.onDone()}>
            Cancel workout
          </button>
        )}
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
