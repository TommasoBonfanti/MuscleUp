import { useState } from 'react'
import { BodyMap } from './BodyMap'
import { db, getOrCreateExercise } from './db'
import { GROUPS, MUSCLE_LABEL, demoSearchUrl, exerciseInfo, type Group } from './exerciseInfo'
import { RecordChart } from './charts'
import { bestOf, fmtNum, fmtSet, liftSessions, withRecords, type LiftMetric } from './stats'
import type { Exercise } from './types'
import { Sheet, fmtDate, useLive } from './ui'

/** Search + muscle-group chips; shared by the Exercises tab and the exercise picker. */
export function useExerciseFilter() {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<Group | 'All'>('All')
  const all = useLive(() => db.exercises.orderBy('name').toArray()) ?? []
  const present = new Set(all.map((e) => exerciseInfo(e.name).group))
  const shown = all.filter(
    (e) => e.name.toLowerCase().includes(q.trim().toLowerCase()) && (group === 'All' || exerciseInfo(e.name).group === group)
  )
  const controls = (
    <>
      <input className="field" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">
        {(['All', ...GROUPS.filter((g) => present.has(g))] as const).map((g) => (
          <button key={g} className={`chip${group === g ? ' on' : ''}`} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>
    </>
  )
  return { q, shown, all, controls }
}

export const muscleLine = (name: string) => {
  const i = exerciseInfo(name)
  if (!i.primary.length || i.group === 'Cardio' || i.group === 'Mobility') return i.group
  return i.primary.map((m) => MUSCLE_LABEL[m]).join(', ')
}

export function ExercisesTab() {
  const [open, setOpen] = useState<Exercise>()
  const { shown, controls } = useExerciseFilter()

  return (
    <div className="screen">
      <div className="head">
        <div className="title">Exercises</div>
        <button
          className="link"
          onClick={async () => {
            const name = prompt('New exercise name')
            if (name?.trim()) await getOrCreateExercise(name)
          }}
        >
          New
        </button>
      </div>
      {controls}
      <div>
        {shown.map((e) => (
          <button key={e.id} className="list-item" onClick={() => setOpen(e)}>
            <div style={{ fontWeight: 600 }}>{e.name}</div>
            <div className="mut small">{muscleLine(e.name)}</div>
          </button>
        ))}
        {shown.length === 0 && <div className="mut small">No exercises match.</div>}
      </div>
      {open && <ExerciseDetail ex={open} onClose={() => setOpen(undefined)} />}
    </div>
  )
}

const METRICS: [LiftMetric, string, string][] = [
  ['top', 'Max weight', 'kg'],
  ['bestReps', 'Reps', 'reps'],
  ['volume', 'Volume', 'kg'],
  ['e1rm', 'Est. 1RM', 'kg'],
]

function About({ name }: { name: string }) {
  const info = exerciseInfo(name)
  return (
    <>
      {info.primary.length > 0 && (
        <div style={{ marginBottom: 8 }}>
          <BodyMap primary={info.primary} secondary={info.secondary} />
          <div className="legend" style={{ justifyContent: 'center' }}>
            <span style={{ color: 'var(--fg)' }}><span className="swatch" style={{ background: 'var(--acc)' }} />{info.primary.map((m) => MUSCLE_LABEL[m]).join(', ')}</span>
            {info.secondary.length > 0 && (
              <span><span className="swatch" style={{ background: 'var(--acc-soft)' }} />{info.secondary.map((m) => MUSCLE_LABEL[m]).join(', ')}</span>
            )}
          </div>
        </div>
      )}
      {info.steps.length > 0 ? (
        <>
          <div className="h2">How to do it</div>
          <ol className="steps">{info.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <div className="h2">Tips</div>
          <ul className="tips">{info.tips.map((s) => <li key={s}>{s}</li>)}</ul>
        </>
      ) : (
        <div className="mut small" style={{ margin: '8px 0' }}>No instructions for this exercise yet.</div>
      )}
      <a className="btn btn-soft" style={{ marginTop: 20 }} href={demoSearchUrl(name)} target="_blank" rel="noopener noreferrer">
        Watch a demo on YouTube
      </a>
    </>
  )
}

const day = (iso: string) => fmtDate(iso, { day: 'numeric', month: 'short', year: 'numeric' })

export function ExerciseDetail(props: { ex: Exercise; onClose: () => void }) {
  const workouts = useLive(() => db.workouts.toArray()) ?? []
  const sessions = liftSessions(workouts, props.ex.id)
  const metrics = METRICS.filter(([k]) => sessions.some((s) => s[k] > 0))
  const [chosen, setMetric] = useState<LiftMetric>()
  const metric = chosen ?? metrics[0]?.[0] ?? 'top'
  const unit = METRICS.find(([k]) => k === metric)![2]
  const [view, setView] = useState<'about' | 'progress'>()
  const tab = view ?? (sessions.length ? 'progress' : 'about')

  const heaviest = bestOf(sessions, 'top')
  const mostReps = bestOf(sessions, 'bestReps')
  const bestVol = bestOf(sessions, 'volume')
  const bestE1rm = bestOf(sessions, 'e1rm')
  const byId = new Map(workouts.map((w) => [w.id, w]))

  async function del() {
    if (sessions.length) return alert(`Used in ${sessions.length} workout(s); it can't be deleted.`)
    if (confirm(`Delete “${props.ex.name}”?`)) {
      await db.exercises.delete(props.ex.id)
      props.onClose()
    }
  }

  return (
    <Sheet title={props.ex.name} left={<button className="link" onClick={props.onClose}>Close</button>}>
      <div className="seg" style={{ marginBottom: 18 }}>
        <button className={tab === 'progress' ? 'on' : ''} onClick={() => setView('progress')}>Progress</button>
        <button className={tab === 'about' ? 'on' : ''} onClick={() => setView('about')}>About</button>
      </div>
      {tab === 'about' ? (
        <About name={props.ex.name} />
      ) : sessions.length === 0 ? (
        <div className="mut">No completed sets yet.</div>
      ) : (
        <>
          {heaviest ? (
            <div style={{ marginBottom: 18 }}>
              <div className="mut small">Heaviest</div>
              <div className="big">{fmtNum(heaviest.top)} kg <span className="mut" style={{ fontSize: 18, fontWeight: 500 }}>× {heaviest.topReps}</span></div>
              <div className="mut small">{day(heaviest.date)}</div>
            </div>
          ) : mostReps ? (
            <div style={{ marginBottom: 18 }}>
              <div className="mut small">Most reps</div>
              <div className="big">{mostReps.bestReps} reps</div>
              <div className="mut small">{day(mostReps.date)}</div>
            </div>
          ) : null}

          {metrics.length > 1 && (
            <div className="seg" style={{ marginBottom: 14 }}>
              {metrics.map(([k, label]) => (
                <button key={k} className={metric === k ? 'on' : ''} onClick={() => setMetric(k)}>{label}</button>
              ))}
            </div>
          )}
          <RecordChart pts={withRecords(sessions, metric)} unit={unit} />

          <div className="h2">Records</div>
          {[
            heaviest && ['Max weight', `${fmtNum(heaviest.top)} kg × ${heaviest.topReps}`, heaviest.date],
            mostReps && ['Most reps', `${mostReps.bestReps}`, mostReps.date],
            bestVol && ['Best session volume', `${fmtNum(bestVol.volume, 0)} kg`, bestVol.date],
            ['Sessions', String(sessions.length), ''],
            bestE1rm && ['Estimated 1RM', `${fmtNum(bestE1rm.e1rm)} kg`, bestE1rm.date],
          ]
            .filter((r): r is string[] => !!r)
            .map(([k, v, d]) => (
              <div key={k} className="kv">
                <span className="mut">{k}</span>
                <span style={{ textAlign: 'right' }}>
                  <span className="strong">{v}</span>
                  {d && <span className="mut small" style={{ display: 'block' }}>{day(d)}</span>}
                </span>
              </div>
            ))}

          <div className="h2">History</div>
          {[...sessions].reverse().slice(0, 30).map((s) => {
            const w = byId.get(s.workoutId)!
            return (
              <div key={s.workoutId} className="list-item">
                <div className="row between small" style={{ marginBottom: 4 }}>
                  <span className="strong">{day(w.start)}</span>
                  <span className="mut">{w.name}</span>
                </div>
                {w.exercises
                  .filter((e) => e.exerciseId === props.ex.id)
                  .flatMap((e) => e.sets)
                  .map((set, i) => (
                    <div key={i} className={`small${set.type === 'warmup' ? ' mut' : ''}`}>{fmtSet(set)}</div>
                  ))}
              </div>
            )
          })}
        </>
      )}
      <button className="btn btn-danger" style={{ marginTop: 16 }} onClick={del}>Delete exercise</button>
    </Sheet>
  )
}
