import { useState } from 'react'
import { BodyMap } from './BodyMap'
import { db, getOrCreateExercise } from './db'
import { GROUPS, MUSCLE_LABEL, demoSearchUrl, exerciseInfo, type Group } from './exerciseInfo'
import { e1rm, exerciseHistory, fmtNum, fmtSet, type ExercisePoint } from './stats'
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
      <div className="row between">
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

type Metric = 'best1rm' | 'bestWeight' | 'volume'
const METRICS: [Metric, string][] = [['best1rm', 'Est. 1RM'], ['bestWeight', 'Heaviest'], ['volume', 'Volume']]

function About({ name }: { name: string }) {
  const info = exerciseInfo(name)
  return (
    <>
      {info.primary.length > 0 && (
        <div className="card" style={{ paddingBottom: 6 }}>
          <BodyMap primary={info.primary} secondary={info.secondary} />
          <div className="row" style={{ gap: 14, justifyContent: 'center', margin: '6px 0 4px', flexWrap: 'wrap' }}>
            <span className="small"><span className="swatch" style={{ background: 'var(--acc)' }} />{info.primary.map((m) => MUSCLE_LABEL[m]).join(', ')}</span>
            {info.secondary.length > 0 && (
              <span className="small mut"><span className="swatch" style={{ background: 'var(--acc-soft)' }} />{info.secondary.map((m) => MUSCLE_LABEL[m]).join(', ')}</span>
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
      <a className="btn btn-soft" style={{ marginTop: 14, textDecoration: 'none' }} href={demoSearchUrl(name)} target="_blank" rel="noopener noreferrer">
        ▶ Watch a demo (YouTube)
      </a>
    </>
  )
}

function ExerciseDetail(props: { ex: Exercise; onClose: () => void }) {
  const [metric, setMetric] = useState<Metric>('best1rm')
  const workouts = useLive(() => db.workouts.toArray()) ?? []
  const pts = exerciseHistory(workouts, props.ex.id)
  const [view, setView] = useState<'about' | 'progress'>()

  const sessions = workouts
    .filter((w) => w.exercises.some((e) => e.exerciseId === props.ex.id))
    .sort((a, b) => b.start.localeCompare(a.start))

  const allSets = sessions.flatMap((w) => w.exercises.filter((e) => e.exerciseId === props.ex.id).flatMap((e) => e.sets)).filter((s) => s.type !== 'warmup')
  const best1rm = Math.max(0, ...allSets.map((s) => e1rm(s.weight, s.reps)))
  const heaviest = Math.max(0, ...allSets.map((s) => s.weight ?? 0))
  const mostReps = Math.max(0, ...allSets.map((s) => s.reps ?? 0))
  const bestVol = Math.max(0, ...pts.map((p) => p.volume))

  // Open on Progress when there's history, otherwise on About.
  const tab = view ?? (pts.length ? 'progress' : 'about')

  async function del() {
    if (sessions.length) return alert(`Used in ${sessions.length} workout(s); it can't be deleted.`)
    if (confirm(`Delete “${props.ex.name}”?`)) {
      await db.exercises.delete(props.ex.id)
      props.onClose()
    }
  }

  return (
    <Sheet title={props.ex.name} left={<button className="link" onClick={props.onClose}>Close</button>}>
      <div className="seg" style={{ marginBottom: 14 }}>
        <button className={tab === 'about' ? 'on' : ''} onClick={() => setView('about')}>About</button>
        <button className={tab === 'progress' ? 'on' : ''} onClick={() => setView('progress')}>Progress</button>
      </div>
      {tab === 'about' ? (
        <About name={props.ex.name} />
      ) : pts.length === 0 ? (
        <div className="mut">No completed sets yet.</div>
      ) : (
        <>
          <div className="seg" style={{ marginBottom: 10 }}>
            {METRICS.map(([k, label]) => (
              <button key={k} className={metric === k ? 'on' : ''} onClick={() => setMetric(k)}>{label}</button>
            ))}
          </div>
          <Chart pts={pts} metric={metric} />
          <div className="h2">Personal records</div>
          <div className="card">
            {[
              ['Estimated 1RM', `${fmtNum(best1rm)} kg`],
              ['Heaviest weight', `${fmtNum(heaviest)} kg`],
              ['Most reps', String(mostReps)],
              ['Best session volume', `${fmtNum(bestVol, 0)} kg`],
              ['Sessions', String(sessions.length)],
            ].map(([k, v]) => (
              <div key={k} className="row between" style={{ padding: '5px 0' }}>
                <span className="mut">{k}</span>
                <span style={{ fontWeight: 600 }}>{v}</span>
              </div>
            ))}
          </div>
          <div className="h2">History</div>
          {sessions.slice(0, 30).map((w) => (
            <div key={w.id} className="card">
              <div className="small" style={{ fontWeight: 600, marginBottom: 4 }}>{fmtDate(w.start)} · {w.name}</div>
              {w.exercises
                .filter((e) => e.exerciseId === props.ex.id)
                .flatMap((e) => e.sets)
                .map((s, i) => (
                  <div key={i} className="small row between">
                    <span>{fmtSet(s)}</span>
                    {e1rm(s.weight, s.reps) > 0 && <span className="mut">{fmtNum(e1rm(s.weight, s.reps))}</span>}
                  </div>
                ))}
            </div>
          ))}
        </>
      )}
      <button className="btn btn-danger" style={{ marginTop: 12 }} onClick={del}>Delete exercise</button>
    </Sheet>
  )
}

function Chart({ pts: all, metric }: { pts: ExercisePoint[]; metric: Metric }) {
  // Sessions without a value for this metric (e.g. only high-rep or bodyweight sets) are left out.
  const pts = all.filter((p) => p[metric] > 0)
  if (!pts.length) return <div className="mut small" style={{ padding: '30px 0', textAlign: 'center' }}>No data for this chart yet.</div>
  const W = 340, H = 160, P = 28
  const vals = pts.map((p) => p[metric])
  const min = Math.min(...vals), max = Math.max(...vals)
  const t0 = new Date(pts[0].date).getTime(), t1 = new Date(pts[pts.length - 1].date).getTime()
  const x = (d: string) => (t1 === t0 ? W / 2 : P + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - P - 8))
  const y = (v: number) => (max === min ? H / 2 : 10 + (1 - (v - min) / (max - min)) * (H - 30))
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p[metric]).toFixed(1)}`).join(' ')
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`}>
      <text x="0" y="14" fontSize="10" fill="var(--mut)">{fmtNum(max, 0)}</text>
      <text x="0" y={H - 20} fontSize="10" fill="var(--mut)">{fmtNum(min, 0)}</text>
      <text x={P} y={H - 4} fontSize="10" fill="var(--mut)">{fmtDate(pts[0].date, { month: 'short', year: '2-digit' })}</text>
      <text x={W - 8} y={H - 4} fontSize="10" fill="var(--mut)" textAnchor="end">{fmtDate(pts[pts.length - 1].date, { month: 'short', year: '2-digit' })}</text>
      <path d={line} fill="none" stroke="var(--acc)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {pts.length < 60 && pts.map((p, i) => <circle key={i} cx={x(p.date)} cy={y(p[metric])} r="2.5" fill="var(--acc)" />)}
    </svg>
  )
}
