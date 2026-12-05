import { useState } from 'react'
import { db, getOrCreateExercise } from './db'
import { e1rm, exerciseHistory, fmtNum, fmtSet, type ExercisePoint } from './stats'
import type { Exercise } from './types'
import { Sheet, fmtDate, useLive } from './ui'

export function ExercisesTab() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Exercise>()
  const all = useLive(() => db.exercises.orderBy('name').toArray()) ?? []
  const shown = all.filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()))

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
      <input className="field" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ marginTop: 12 }}>
        {shown.map((e) => (
          <button key={e.id} className="list-item" onClick={() => setOpen(e)}>
            <div style={{ fontWeight: 600 }}>{e.name}</div>
            {e.category && <div className="mut small">{e.category}</div>}
          </button>
        ))}
      </div>
      {open && <ExerciseDetail ex={open} onClose={() => setOpen(undefined)} />}
    </div>
  )
}

type Metric = 'best1rm' | 'bestWeight' | 'volume'
const METRICS: [Metric, string][] = [['best1rm', 'Est. 1RM'], ['bestWeight', 'Heaviest'], ['volume', 'Volume']]

function ExerciseDetail(props: { ex: Exercise; onClose: () => void }) {
  const [metric, setMetric] = useState<Metric>('best1rm')
  const workouts = useLive(() => db.workouts.toArray()) ?? []
  const pts = exerciseHistory(workouts, props.ex.id)

  const sessions = workouts
    .filter((w) => w.exercises.some((e) => e.exerciseId === props.ex.id))
    .sort((a, b) => b.start.localeCompare(a.start))

  const allSets = sessions.flatMap((w) => w.exercises.filter((e) => e.exerciseId === props.ex.id).flatMap((e) => e.sets)).filter((s) => s.type !== 'warmup')
  const best1rm = Math.max(0, ...allSets.map((s) => e1rm(s.weight, s.reps)))
  const heaviest = Math.max(0, ...allSets.map((s) => s.weight ?? 0))
  const mostReps = Math.max(0, ...allSets.map((s) => s.reps ?? 0))
  const bestVol = Math.max(0, ...pts.map((p) => p.volume))

  async function del() {
    if (sessions.length) return alert(`Used in ${sessions.length} workout(s); it can't be deleted.`)
    if (confirm(`Delete “${props.ex.name}”?`)) {
      await db.exercises.delete(props.ex.id)
      props.onClose()
    }
  }

  return (
    <Sheet title={props.ex.name} left={<button className="link" onClick={props.onClose}>Close</button>}>
      {pts.length === 0 ? (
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

function Chart({ pts, metric }: { pts: ExercisePoint[]; metric: Metric }) {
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
