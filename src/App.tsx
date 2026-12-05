import { useEffect, useState } from 'react'
import { kvDel, kvGet, kvSet, seedIfEmpty } from './db'
import { ExercisesTab } from './Exercises'
import { HistoryTab } from './History'
import { ProfileTab } from './Profile'
import { fmtDuration } from './stats'
import type { ThemePref, Workout } from './types'
import { Icon } from './ui'
import { ActiveWorkout, WorkoutTab } from './Workout'

type Tab = 'profile' | 'history' | 'workout' | 'exercises'
const TABS: [Tab, string, JSX.Element][] = [
  ['profile', 'Profile', Icon.user],
  ['history', 'History', Icon.history],
  ['workout', 'Workout', Icon.plus],
  ['exercises', 'Exercises', Icon.barbell],
]

function applyTheme(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#15171A' : '#FFFFFF')
}

export default function App() {
  const [tab, setTab] = useState<Tab>('workout')
  const [theme, setTheme] = useState<ThemePref>(() => (localStorage.getItem('theme') as ThemePref) || 'system')
  const [active, setActive] = useState<Workout>()
  const [showActive, setShowActive] = useState(false)
  const [, tick] = useState(0)

  useEffect(() => {
    seedIfEmpty()
    // An unfinished workout survives closing the app.
    kvGet<Workout>('active').then((w) => w && setActive(w))
  }, [])

  useEffect(() => {
    applyTheme(theme)
    localStorage.setItem('theme', theme)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme(theme)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])

  // Keeps the minimised-workout timer bar ticking.
  useEffect(() => {
    if (!active || showActive) return
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [active, showActive])

  const changeActive = (w: Workout | undefined) => {
    setActive(w)
    if (w) kvSet('active', w)
    else kvDel('active')
  }

  return (
    <div className="app">
      {tab === 'profile' && <ProfileTab theme={theme} onTheme={setTheme} />}
      {tab === 'history' && <HistoryTab />}
      {tab === 'workout' && (
        <WorkoutTab
          active={!!active}
          onResume={() => setShowActive(true)}
          onStart={(w) => {
            changeActive(w)
            setShowActive(true)
          }}
        />
      )}
      {tab === 'exercises' && <ExercisesTab />}

      {active && !showActive && (
        <button className="resume" onClick={() => setShowActive(true)}>
          <span>{active.name}</span>
          <span className="mut">{fmtDuration((Date.now() - new Date(active.start).getTime()) / 1000)}</span>
        </button>
      )}

      <nav className="tabbar">
        {TABS.map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {icon}
            {label}
          </button>
        ))}
      </nav>

      {active && showActive && (
        <ActiveWorkout
          workout={active}
          onChange={changeActive}
          onClose={() => setShowActive(false)}
          onDone={() => {
            changeActive(undefined)
            setShowActive(false)
            setTab('history')
          }}
        />
      )}
    </div>
  )
}
