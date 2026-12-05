import { useState } from 'react'
import { GROUP_OF, exerciseInfo, type Group } from './exerciseInfo'
import { MUSCLE_GROUPS, recentRecords } from './insights'
import { LOCALE, fmtNum, workoutVolume } from './stats'
import type { Exercise, Workout } from './types'
import { Sheet } from './ui'

const hardSets = (w: Workout) => w.exercises.flatMap((e) => e.sets.filter((s) => s.type !== 'warmup'))
const WEEK = 7 * 864e5

const mondayOf = (d: Date) => {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7))
  return m.getTime()
}

function longestStreak(ws: Workout[]) {
  const weeks = [...new Set(ws.map((w) => mondayOf(new Date(w.start))))].sort((a, b) => a - b)
  let best = 0, run = 0
  weeks.forEach((wk, i) => {
    // 6–8 days apart covers daylight-saving shifts.
    run = i > 0 && Math.abs(wk - weeks[i - 1] - WEEK) < 2 * 3600e3 ? run + 1 : 1
    best = Math.max(best, run)
  })
  return best
}

function review(all: Workout[], year: number, exMap: Map<string, Exercise>) {
  const ws = all.filter((w) => new Date(w.start).getFullYear() === year)
  const prevYear = all.filter((w) => new Date(w.start).getFullYear() === year - 1).length
  const sets = ws.flatMap(hardSets)
  // Workouts never stopped in another app (hours long) would skew the total: count at most 4 h each.
  const hours = ws.reduce((t, w) => t + Math.min(w.durationSec, 4 * 3600), 0) / 3600

  const months = Array.from({ length: 12 }, (_, m) => ws.filter((w) => new Date(w.start).getMonth() === m).length)
  const bestMonth = months.indexOf(Math.max(...months))
  const weekdays = Array.from({ length: 7 }, (_, d) => ws.filter((w) => (new Date(w.start).getDay() + 6) % 7 === d).length)
  const topDay = weekdays.indexOf(Math.max(...weekdays))
  const hourOf = (w: Workout) => new Date(w.start).getHours()
  const slots = [
    ['mornings', ws.filter((w) => hourOf(w) < 12).length],
    ['afternoons', ws.filter((w) => hourOf(w) >= 12 && hourOf(w) < 18).length],
    ['evenings', ws.filter((w) => hourOf(w) >= 18).length],
  ] as const
  const slot = [...slots].sort((a, b) => b[1] - a[1])[0][0]

  // Most-done exercises.
  const count = new Map<string, number>()
  for (const w of ws) for (const id of new Set(w.exercises.map((e) => e.exerciseId))) count.set(id, (count.get(id) ?? 0) + 1)
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 5)

  // Biggest gains: best weight before the year (or at its first session) → best by its end.
  const gains: { id: string; from: number; to: number }[] = []
  for (const [id, n] of count) {
    if (n < 3) continue
    const topOf = (w: Workout) =>
      Math.max(0, ...w.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets.filter((s) => s.type !== 'warmup').map((s) => s.weight ?? 0)))
    const before = all.filter((w) => new Date(w.start).getFullYear() < year).map(topOf)
    const during = ws.map(topOf).filter((v) => v > 0)
    const from = Math.max(0, ...before) || during[0] || 0
    const to = Math.max(0, ...during)
    if (from > 0 && to > from) gains.push({ id, from, to })
  }
  gains.sort((a, b) => (b.to - b.from) / b.from - (a.to - a.from) / a.from)

  // Where the work went: hard sets per muscle group (main muscles only).
  const split = new Map<Group, number>()
  for (const w of ws)
    for (const e of w.exercises) {
      const n = e.sets.filter((s) => s.type !== 'warmup').length
      const groups = new Set(exerciseInfo(exMap.get(e.exerciseId)?.name ?? '').primary.map((m) => GROUP_OF[m]))
      for (const g of groups) split.set(g, (split.get(g) ?? 0) + n)
    }
  const splitTotal = MUSCLE_GROUPS.reduce((t, g) => t + (split.get(g) ?? 0), 0)

  const records = recentRecords(all, 10000).filter((r) => new Date(r.date).getFullYear() === year).length

  return {
    ws, prevYear, sets, hours, months, bestMonth, topDay, slot, top, gains: gains.slice(0, 5), records,
    tonnes: ws.reduce((t, w) => t + workoutVolume(w), 0) / 1000,
    reps: sets.reduce((t, s) => t + (s.reps ?? 0), 0),
    streak: longestStreak(ws),
    split: MUSCLE_GROUPS.map((g) => ({ g, pct: splitTotal ? (split.get(g) ?? 0) / splitTotal : 0 })).filter((x) => x.pct > 0),
  }
}

const monthName = (m: number) => new Date(2024, m, 1).toLocaleDateString(LOCALE, { month: 'long' })
const dayName = (d: number) => new Date(2024, 0, 1 + d).toLocaleDateString(LOCALE, { weekday: 'long' }) // 1 Jan 2024: Monday

export function YearReview(props: { workouts: Workout[]; exMap: Map<string, Exercise>; onClose: () => void }) {
  const years = [...new Set(props.workouts.map((w) => new Date(w.start).getFullYear()))].sort((a, b) => b - a)
  const [year, setYear] = useState(years[0])
  const r = review(props.workouts, year, props.exMap)
  const name = (id: string) => props.exMap.get(id)?.name ?? '?'
  const diff = r.ws.length - r.prevYear

  return (
    <Sheet title="Year in review" left={<button className="link" onClick={props.onClose}>Close</button>}>
      <div className="tabs">
        {years.map((y) => <button key={y} className={y === year ? 'on' : ''} onClick={() => setYear(y)}>{y}</button>)}
      </div>

      <div className="big" style={{ fontSize: 44, marginTop: 8 }}>{r.ws.length}</div>
      <div className="mut">
        workouts in {year}
        {r.prevYear > 0 && ` · ${diff >= 0 ? '+' : ''}${diff} vs ${year - 1}`}
      </div>

      <div className="stats" style={{ marginTop: 22 }}>
        <div><div className="v">{fmtNum(r.hours, 0)}</div><div className="k">Hours</div></div>
        <div><div className="v">{fmtNum(r.tonnes, 0)}</div><div className="k">Tonnes</div></div>
        <div><div className="v">{fmtNum(r.sets.length, 0)}</div><div className="k">Sets</div></div>
        <div><div className="v">{fmtNum(r.reps, 0)}</div><div className="k">Reps</div></div>
      </div>

      <div className="h2">Habits</div>
      <div className="kv"><span className="mut">Busiest month</span><span>{monthName(r.bestMonth)} · {r.months[r.bestMonth]}</span></div>
      <div className="kv"><span className="mut">Longest streak</span><span>{r.streak} week{r.streak === 1 ? '' : 's'} in a row</span></div>
      <div className="kv"><span className="mut">Favourite day</span><span>{dayName(r.topDay)}</span></div>
      <div className="kv"><span className="mut">Usually trained</span><span>{r.slot}</span></div>
      <div className="kv"><span className="mut">Weight records</span><span>{r.records}</span></div>

      {r.gains.length > 0 && (
        <>
          <div className="h2">Biggest gains</div>
          {r.gains.map((g) => (
            <div key={g.id} className="kv">
              <span>{name(g.id)}</span>
              <span>
                <span className="mut">{fmtNum(g.from)} → </span>
                <span className="strong">{fmtNum(g.to)} kg</span>
                <span className="small" style={{ color: 'var(--green)', marginLeft: 6 }}>+{fmtNum(((g.to - g.from) / g.from) * 100, 0)}%</span>
              </span>
            </div>
          ))}
        </>
      )}

      <div className="h2">Most done</div>
      {r.top.map(([id, n]) => (
        <div key={id} className="row" style={{ padding: '5px 0', gap: 10 }}>
          <span className="small grow" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name(id)}</span>
          <div className="bar" style={{ width: '40%', flex: 'none' }}><div style={{ width: `${(n / r.top[0][1]) * 100}%` }} /></div>
          <span className="small mut" style={{ width: 28, textAlign: 'right' }}>{n}</span>
        </div>
      ))}

      <div className="h2">Where your sets went</div>
      {[...r.split].sort((a, b) => b.pct - a.pct).map((x) => (
        <div key={x.g} className="row" style={{ padding: '5px 0', gap: 10 }}>
          <span className="small grow">{x.g}</span>
          <div className="bar" style={{ width: '40%', flex: 'none' }}><div style={{ width: `${(x.pct / r.split.reduce((m, y) => Math.max(m, y.pct), 0)) * 100}%` }} /></div>
          <span className="small mut" style={{ width: 28, textAlign: 'right' }}>{fmtNum(x.pct * 100, 0)}%</span>
        </div>
      ))}
    </Sheet>
  )
}
