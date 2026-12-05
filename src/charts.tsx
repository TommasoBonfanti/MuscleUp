import { LOCALE, fmtNum } from './stats'

// Small hand-made SVG charts. Colours come from CSS variables, so they follow light/dark mode.

export type RecordPoint = { date: string; v: number; best: number; pr: boolean }

const t = (iso: string) => new Date(iso).getTime()

function niceStep(range: number, count: number) {
  const raw = range / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const f = raw / mag
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag
}

function ticks(min: number, max: number) {
  if (max === min) return { lo: Math.max(0, min - 1), hi: max + 1, list: [min] }
  const step = niceStep(max - min, 3)
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const list: number[] = []
  for (let v = lo; v <= hi + step / 1e6; v += step) list.push(v)
  return { lo, hi, list }
}

/**
 * Each session's value as a faint dot, and the record so far as a step line that only ever
 * goes up: lighter days don't hide your progress. New records are solid dots.
 */
export function RecordChart({ pts, unit }: { pts: RecordPoint[]; unit: string }) {
  if (!pts.length) return <div className="mut small" style={{ padding: '36px 0', textAlign: 'center' }}>No data yet.</div>
  const W = 340, H = 190, L = 34, R = 6, T = 8, B = 20
  const { lo, hi, list } = ticks(Math.min(...pts.map((p) => p.v)), Math.max(...pts.map((p) => p.v)))
  const t0 = t(pts[0].date), t1 = Math.max(t(pts[pts.length - 1].date), t0 + 864e5)
  const x = (d: string) => L + ((t(d) - t0) / (t1 - t0)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)

  let d = `M${x(pts[0].date)},${y(pts[0].best)}`
  for (const p of pts.slice(1)) d += ` H${x(p.date).toFixed(1)} V${y(p.best).toFixed(1)}`
  d += ` H${W - R}`

  // A label at each new year (or the first date when the range is short).
  const years: { x: number; label: string }[] = []
  for (let yr = new Date(t0).getFullYear() + 1; yr <= new Date(t1).getFullYear(); yr++) {
    years.push({ x: x(new Date(yr, 0, 1).toISOString()), label: String(yr) })
  }
  if (!years.length) years.push({ x: L, label: new Date(t0).toLocaleDateString(LOCALE, { month: 'short', year: 'numeric' }) })
  else if (years[0].x - L > 34) years.unshift({ x: L, label: String(new Date(t0).getFullYear()) })

  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`}>
        {list.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={L - 6} y={y(v) + 3} textAnchor="end">{fmtNum(v)}</text>
          </g>
        ))}
        {years.map((yr) => (
          <g key={yr.label}>
            <line x1={yr.x} x2={yr.x} y1={T} y2={H - B} stroke="var(--line)" strokeDasharray="2 3" />
            <text x={yr.x + 3} y={H - 6}>{yr.label}</text>
          </g>
        ))}
        {pts.map((p, i) => <circle key={i} cx={x(p.date)} cy={y(p.v)} r="2.2" fill="var(--mut)" opacity="0.45" />)}
        <path d={d} fill="none" stroke="var(--acc)" strokeWidth="2" strokeLinejoin="round" />
        {pts.filter((p) => p.pr).map((p, i) => <circle key={i} cx={x(p.date)} cy={y(p.v)} r="3.2" fill="var(--acc)" />)}
      </svg>
      <div className="legend">
        <span><span className="swatch" style={{ background: 'var(--acc)' }} />Best so far ({unit})</span>
        <span><span className="swatch" style={{ background: 'var(--mut)', opacity: 0.45 }} />Each session</span>
      </div>
    </div>
  )
}

/** Tiny record line for a summary tile. */
export function Sparkline({ pts }: { pts: RecordPoint[] }) {
  const W = 120, H = 34
  if (pts.length < 2) return <svg className="chart" viewBox={`0 0 ${W} ${H}`} />
  const vals = pts.map((p) => p.best)
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const t0 = t(pts[0].date), t1 = t(pts[pts.length - 1].date) || t0 + 1
  const x = (d: string) => ((t(d) - t0) / (t1 - t0 || 1)) * W
  const y = (v: number) => (hi === lo ? H / 2 : 3 + (1 - (v - lo) / (hi - lo)) * (H - 6))
  let d = `M0,${y(pts[0].best)}`
  for (const p of pts.slice(1)) d += ` H${x(p.date).toFixed(1)} V${y(p.best).toFixed(1)}`
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ marginTop: 6 }}>
      <path d={`${d} V${H} H0 Z`} fill="var(--acc)" opacity="0.08" />
      <path d={d} fill="none" stroke="var(--acc)" strokeWidth="1.6" />
    </svg>
  )
}

/** Vertical bars, e.g. workouts per month. `mark` labels a bar underneath. */
export function Bars({ bars, avg }: { bars: { v: number; mark?: string; title: string }[]; avg?: number }) {
  const W = 340, H = 120, B = 16, T = 6
  const max = Math.max(1, ...bars.map((b) => b.v))
  const bw = W / bars.length
  const y = (v: number) => T + (1 - v / max) * (H - T - B)
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`}>
      <line x1="0" x2={W} y1={H - B} y2={H - B} stroke="var(--line)" />
      {bars.map((b, i) => (
        <g key={i}>
          <title>{b.title}</title>
          {b.v > 0 && <rect x={i * bw + bw * 0.18} y={y(b.v)} width={bw * 0.64} height={H - B - y(b.v)} rx={Math.min(2, bw * 0.2)} fill="var(--acc)" />}
          {b.mark && <text x={i * bw + bw * 0.18} y={H - 3}>{b.mark}</text>}
        </g>
      ))}
      {avg != null && avg > 0 && (
        <>
          <line x1="0" x2={W} y1={y(avg)} y2={y(avg)} stroke="var(--fg)" strokeDasharray="3 3" opacity="0.5" />
          <text x={W} y={y(avg) - 4} textAnchor="end">avg {fmtNum(avg)}</text>
        </>
      )}
      <text x="0" y={T + 8}>{max}</text>
    </svg>
  )
}

/** Weekly hard sets per muscle group, against the 10–20 sets/week range research points to. */
export function MuscleBars({ rows }: { rows: { group: string; sets: number; freq: number }[] }) {
  const scale = Math.max(24, ...rows.map((r) => r.sets))
  const pct = (v: number) => `${(v / scale) * 100}%`
  return (
    <div>
      {rows.map((r) => (
        <div key={r.group} className="row" style={{ padding: '5px 0', gap: 10 }}>
          <span className="small" style={{ width: 84, flex: 'none' }}>{r.group}</span>
          <div className="grow" style={{ position: 'relative', height: 10 }}>
            <div style={{ position: 'absolute', inset: 0, background: 'var(--input)', borderRadius: 5 }} />
            <div style={{ position: 'absolute', top: 0, bottom: 0, left: pct(10), width: pct(10), background: 'var(--acc-soft)', opacity: 0.35 }} />
            <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: pct(r.sets), background: 'var(--acc)', borderRadius: 5 }} />
          </div>
          <span className="small strong" style={{ width: 30, textAlign: 'right', flex: 'none' }}>{fmtNum(r.sets, 0)}</span>
          <span className="small mut" style={{ width: 40, textAlign: 'right', flex: 'none' }}>{fmtNum(r.freq)}×</span>
        </div>
      ))}
      <div className="legend">
        <span><span className="swatch" style={{ background: 'var(--acc)' }} />Hard sets / week</span>
        <span><span className="swatch" style={{ background: 'var(--acc-soft)' }} />10–20 range</span>
        <span>×: days / week</span>
      </div>
    </div>
  )
}
