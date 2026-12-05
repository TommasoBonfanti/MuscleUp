import { useState } from 'react'
import { db, uid } from './db'
import { ExercisePicker } from './ExercisePicker'
import { perWeek } from './insights'
import { bestOf, fmtNum, liftSessions } from './stats'
import type { Exercise, Goal, Workout } from './types'
import { Sheet, fmtDate, toast, useLive } from './ui'

const TYPES: [Goal['type'], string][] = [['lift', 'Weight'], ['reps', 'Reps'], ['frequency', 'Consistency'], ['custom', 'Other']]
const short = (name: string) => name.replace(/\s*\(.*\)\s*$/, '')

/** Where you stand on a goal right now. */
function current(g: Goal, workouts: Workout[]): number {
  if (g.type === 'frequency') return perWeek(workouts, 4)
  if (!g.exerciseId) return 0
  const sessions = liftSessions(workouts, g.exerciseId)
  return g.type === 'lift' ? bestOf(sessions, 'top')?.top ?? 0 : bestOf(sessions, 'bestReps')?.bestReps ?? 0
}

export function goalTitle(g: Goal, exMap: Map<string, Exercise>) {
  const ex = g.exerciseId ? short(exMap.get(g.exerciseId)?.name ?? '?') : ''
  if (g.type === 'lift') return `${ex} ${fmtNum(g.target ?? 0, 2)} kg`
  if (g.type === 'reps') return `${ex} × ${g.target}`
  if (g.type === 'frequency') return `${fmtNum(g.target ?? 0)} workouts a week`
  return g.text ?? ''
}

function progress(g: Goal, workouts: Workout[]) {
  if (g.type === 'custom') return { now: 0, pct: g.doneAt ? 1 : 0, reached: !!g.doneAt }
  const now = current(g, workouts)
  const target = g.target ?? 0
  const from = Math.min(g.startValue ?? 0, target)
  const pct = target <= from ? (now >= target ? 1 : 0) : Math.max(0, Math.min(1, (now - from) / (target - from)))
  return { now, pct, reached: now >= target }
}

const daysLeft = (deadline: string) => Math.ceil((new Date(`${deadline}T23:59:59`).getTime() - Date.now()) / 864e5)

export function GoalsPanel(props: { workouts: Workout[]; exMap: Map<string, Exercise> }) {
  const goals = (useLive(() => db.goals.toArray()) ?? []).sort((a, b) => a.deadline.localeCompare(b.deadline))
  const [open, setOpen] = useState<Goal | 'new'>()

  return (
    <>
      <div className="row between" style={{ marginTop: 30, marginBottom: 6 }}>
        <div className="h2" style={{ margin: 0 }}>Goals</div>
        <button className="link small" onClick={() => setOpen('new')}>Add</button>
      </div>
      {goals.length === 0 && (
        <button className="mut small" style={{ textAlign: 'left', padding: '6px 0' }} onClick={() => setOpen('new')}>
          Set a target for the coming months: a weight on a lift, a number of reps, or how often you train.
        </button>
      )}
      {goals.map((g) => {
        const p = progress(g, props.workouts)
        const left = daysLeft(g.deadline)
        const unit = g.type === 'lift' ? ' kg' : g.type === 'reps' ? ' reps' : g.type === 'frequency' ? ' / week' : ''
        const status = p.reached
          ? 'Reached'
          : left < 0
            ? `Ended ${fmtDate(g.deadline, { day: 'numeric', month: 'short' })}`
            : left === 0
              ? 'Last day'
              : left <= 60
                ? `${left} days left`
                : `By ${fmtDate(g.deadline, { day: 'numeric', month: 'short', year: 'numeric' })}`
        return (
          <button key={g.id} className="list-item" onClick={() => setOpen(g)} style={{ opacity: left < 0 && !p.reached ? 0.55 : 1 }}>
            <div className="row between" style={{ alignItems: 'baseline' }}>
              <span style={{ fontWeight: 500 }}>{goalTitle(g, props.exMap)}</span>
              <span className="small" style={{ color: p.reached ? 'var(--green)' : 'var(--mut)', flex: 'none' }}>{status}</span>
            </div>
            <div className="bar" style={{ marginTop: 8 }}>
              <div style={{ width: `${p.pct * 100}%`, background: p.reached ? 'var(--green)' : 'var(--acc)' }} />
            </div>
            {g.type !== 'custom' && (
              <div className="mut small" style={{ marginTop: 5 }}>
                Now {fmtNum(p.now, 2)}{unit} · target {fmtNum(g.target ?? 0, 2)}{unit}
              </div>
            )}
          </button>
        )
      })}
      {open && <GoalEditor goal={open === 'new' ? undefined : open} workouts={props.workouts} exMap={props.exMap} onClose={() => setOpen(undefined)} />}
    </>
  )
}

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const inMonths = (n: number) => {
  const d = new Date()
  d.setMonth(d.getMonth() + n)
  return isoDay(d)
}

function GoalEditor(props: { goal?: Goal; workouts: Workout[]; exMap: Map<string, Exercise>; onClose: () => void }) {
  const [g, setG] = useState<Goal>(
    () => props.goal ?? { id: uid(), type: 'lift', start: new Date().toISOString(), deadline: inMonths(3) }
  )
  const [picking, setPicking] = useState(false)
  const set = (patch: Partial<Goal>) => setG({ ...g, ...patch })
  const needsExercise = g.type === 'lift' || g.type === 'reps'
  const now = g.type === 'custom' || (needsExercise && !g.exerciseId) ? undefined : current(g, props.workouts)
  const unit = g.type === 'lift' ? 'kg' : g.type === 'reps' ? 'reps' : 'workouts / week'

  async function save() {
    if (needsExercise && !g.exerciseId) return toast('Pick an exercise')
    if (g.type === 'custom' ? !g.text?.trim() : !(g.target! > 0)) return toast(g.type === 'custom' ? 'Describe the goal' : 'Enter a target')
    // Progress is measured from where you were when the goal was set.
    const startValue = props.goal && props.goal.type === g.type && props.goal.exerciseId === g.exerciseId ? props.goal.startValue : now
    await db.goals.put({ ...g, text: g.text?.trim(), startValue })
    props.onClose()
  }
  async function del() {
    if (!confirm('Delete this goal?')) return
    await db.goals.delete(g.id)
    props.onClose()
  }

  return (
    <>
      <Sheet
        title={props.goal ? 'Edit goal' : 'New goal'}
        left={<button className="link" onClick={props.onClose}>Cancel</button>}
        right={<button className="pill btn-primary" onClick={save}>Save</button>}
      >
        <div className="seg" style={{ marginBottom: 20 }}>
          {TYPES.map(([t, label]) => (
            <button key={t} className={g.type === t ? 'on' : ''} onClick={() => set({ type: t })}>{label}</button>
          ))}
        </div>

        {needsExercise && (
          <>
            <div className="h2" style={{ marginTop: 0 }}>Exercise</div>
            <button className="field" style={{ textAlign: 'left', color: g.exerciseId ? 'var(--fg)' : 'var(--mut)' }} onClick={() => setPicking(true)}>
              {g.exerciseId ? props.exMap.get(g.exerciseId)?.name : 'Choose an exercise'}
            </button>
          </>
        )}

        {g.type === 'custom' ? (
          <>
            <div className="h2" style={{ marginTop: 0 }}>Goal</div>
            <input className="field" placeholder="e.g. First muscle-up" value={g.text ?? ''} onChange={(e) => set({ text: e.target.value })} />
            {props.goal && (
              <button className="btn btn-soft" style={{ marginTop: 12 }} onClick={() => set({ doneAt: g.doneAt ? undefined : new Date().toISOString() })}>
                {g.doneAt ? 'Mark as not done' : 'Mark as done'}
              </button>
            )}
          </>
        ) : (
          <>
            <div className="h2">Target ({unit})</div>
            <input
              className="field"
              inputMode="decimal"
              value={g.target ?? ''}
              onChange={(e) => {
                const v = Number(e.target.value.replace(',', '.'))
                set({ target: e.target.value === '' || isNaN(v) ? undefined : v })
              }}
            />
            {now != null && (
              <div className="mut small" style={{ marginTop: 6 }}>
                {g.type === 'frequency' ? 'Last 4 weeks' : 'Your best so far'}: {fmtNum(now, 2)} {unit}
              </div>
            )}
          </>
        )}

        <div className="h2">By</div>
        <div className="chips" style={{ paddingTop: 0 }}>
          {[1, 3, 6, 12].map((m) => (
            <button key={m} className={`chip${g.deadline === inMonths(m) ? ' on' : ''}`} onClick={() => set({ deadline: inMonths(m) })}>
              {m === 12 ? '1 year' : `${m} month${m > 1 ? 's' : ''}`}
            </button>
          ))}
        </div>
        <input className="field" type="date" value={g.deadline} onChange={(e) => e.target.value && set({ deadline: e.target.value })} />

        {props.goal && <button className="btn btn-danger" style={{ marginTop: 24 }} onClick={del}>Delete goal</button>}
      </Sheet>
      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false)
            set({ exerciseId: ex.id })
          }}
        />
      )}
    </>
  )
}
