import type { ReactNode } from 'react'
import type { Muscle } from './exerciseInfo'

// Front + back body map. Shapes are drawn for the LEFT half of each figure (x < 50)
// and mirrored for the right half. Coordinates are in a 100 × 190 box per figure.

type Shape = { m?: Muscle; el: (fill: string, key: string) => ReactNode }

const ell = (m: Muscle | undefined, cx: number, cy: number, rx: number, ry: number, rot = 0): Shape => ({
  m,
  el: (fill, key) => (
    <ellipse key={key} cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined} />
  ),
})
const path = (m: Muscle | undefined, d: string): Shape => ({ m, el: (fill, key) => <path key={key} d={d} fill={fill} /> })

const FRONT: Shape[] = [
  path('traps', 'M45,27 L36.5,32.5 L45,32.5 Z'),
  ell('side-delts', 26.5, 40.5, 4.5, 7.5),
  ell('front-delts', 31.5, 38.5, 5.5, 6.5),
  path('chest', 'M49.3,34 L37.5,34.5 Q32.5,40 34,49 Q41,54.5 49.3,51.5 Z'),
  ell('biceps', 27, 56.5, 4.3, 9),
  ell('forearms', 24.2, 77.5, 3.8, 10.5, 8),
  path('abs', 'M49.3,54.5 L43.5,55 L43.5,84 Q46,90 49.3,91 Z'),
  path('obliques', 'M42.5,55.5 L36,53.5 Q34,66 36.8,80 L42.5,86 Z'),
  ell('abductors', 31.2, 97, 2.5, 6.5),
  ell('hip-flexors', 41.5, 94.5, 2.6, 4.5, -25),
  path('quads', 'M38,97.5 Q32.2,105 33,122 Q34.5,136 40,139.5 L45.3,138.5 Q47.3,120 45.2,101 Z'),
  path('adductors', 'M49.2,98 L46.4,100 Q48,115 46.6,131 L48.8,129 Q49.8,112 49.2,98 Z'),
  ell('calves', 34.6, 155, 3.2, 12),
  ell('shins', 39.4, 156, 3.4, 14),
]

const BACK: Shape[] = [
  path('traps', 'M50,24 L45,27.5 L36,33.5 L43.5,37.5 L50,58 Z'),
  ell('side-delts', 26, 41, 4, 7),
  ell('rear-delts', 30.5, 39.5, 5.5, 6),
  path('upper-back', 'M43,38.5 L36.5,36.5 Q33.2,40.5 34.2,46 L45.3,50.5 Z'),
  path('lats', 'M45.8,52.5 L34.6,48 Q33,60 38,74 L46.3,70 Z'),
  path('lower-back', 'M49.3,61 L47,71.5 L43.2,76 L43.2,88 L49.3,89.5 Z'),
  ell('triceps', 26.6, 56.5, 4.5, 9),
  ell('forearms', 24.2, 77.5, 3.8, 10.5, 8),
  ell('abductors', 32.2, 94.5, 3, 6),
  ell('glutes', 41.5, 99.5, 8, 9),
  ell('hamstrings', 39.6, 124, 6.4, 15.5),
  ell('adductors', 47.2, 117, 1.8, 9),
  ell('calves', 38.6, 155, 5, 11.5),
]

// Head, neck, hands and feet: not muscles, just the figure.
const BODY: Shape[] = [ell(undefined, 21.5, 93.5, 3, 4), ell(undefined, 37, 177.5, 4.2, 2.6)]

function Figure({ shapes, x, label, primary, secondary }: { shapes: Shape[]; x: number; label: string; primary: Set<Muscle>; secondary: Set<Muscle> }) {
  const fill = (m?: Muscle) =>
    !m ? 'var(--input)' : primary.has(m) ? 'var(--acc)' : secondary.has(m) ? 'var(--acc-soft)' : 'var(--muscle)'
  const half = (side: string) => [...BODY, ...shapes].map((s, i) => s.el(fill(s.m), `${side}${i}`))
  return (
    <g transform={`translate(${x} 0)`}>
      <circle cx="50" cy="13.5" r="9.5" fill="var(--input)" />
      <rect x="45.5" y="21.5" width="9" height="7" rx="2" fill="var(--input)" />
      <g>{half('l')}</g>
      <g transform="translate(100 0) scale(-1 1)">{half('r')}</g>
      <text x="50" y="189" textAnchor="middle" fontSize="7" fill="var(--mut)">{label}</text>
    </g>
  )
}

export function BodyMap(props: { primary: Muscle[]; secondary: Muscle[]; height?: number }) {
  const p = new Set(props.primary)
  const s = new Set(props.secondary)
  return (
    <svg viewBox="0 0 200 192" style={{ width: '100%', height: props.height ?? 260, display: 'block' }} role="img" aria-label="Muscles worked">
      <Figure shapes={FRONT} x={0} label="Front" primary={p} secondary={s} />
      <Figure shapes={BACK} x={100} label="Back" primary={p} secondary={s} />
    </svg>
  )
}
