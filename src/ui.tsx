import { liveQuery } from 'dexie'
import { LOCALE } from './stats'
import { useEffect, useState, type ReactNode } from 'react'

/** Re-runs a Dexie query whenever the data it reads changes. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const [value, setValue] = useState<T>()
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: console.error })
    return () => sub.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return value
}

export function Sheet(props: { title: ReactNode; left?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="sheet-bg" />
      <div className="sheet">
        <div className="sheet-head">
          <div>{props.left}</div>
          <div className="t">{props.title}</div>
          <div>{props.right}</div>
        </div>
        <div className="sheet-body">{props.children}</div>
      </div>
    </>
  )
}

let toastTimer: number | undefined
export function toast(msg: string) {
  document.querySelector('.toast')?.remove()
  const el = document.createElement('div')
  el.className = 'toast'
  el.textContent = msg
  document.body.appendChild(el)
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => el.remove(), 2600)
}

const path = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
)

export const Icon = {
  user: path(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>),
  history: path(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  plus: path(<><path d="M12 5v14M5 12h14" /></>),
  barbell: path(<><path d="M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8" /></>),
  check: path(<path d="M5 12l5 5L20 7" />),
  calendar: path(<><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>),
  gear: path(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>),
  left: path(<path d="M15 5l-7 7 7 7" />),
  right: path(<path d="M9 5l7 7-7 7" />),
}

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso).toLocaleDateString(LOCALE, opts)
