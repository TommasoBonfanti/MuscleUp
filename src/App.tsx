import { useEffect, useState } from 'react'
import { dataKeyFor, signOutDevice, storedAccount, type Account } from './auth'
import { adoptOldData, discardOldData, oldDataCount } from './data'
import { deleteUserDb, kvDel, kvGet, kvSet, openUserDb } from './db'
import { ExercisesTab } from './Exercises'
import { HistoryTab } from './History'
import { Login } from './Login'
import { ProfileTab } from './Profile'
import { fmtDuration } from './stats'
import { startSync, stopSync } from './sync'
import type { ThemePref, Workout } from './types'
import { Icon, toast } from './ui'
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

// Runs once per account per app start (React may run effects twice in development).
const prepared = new Map<string, Promise<void>>()
function prepare(account: Account) {
  let p = prepared.get(account.userKey)
  if (!p) {
    p = (async () => {
      await openUserDb(account.userKey)
      const old = await oldDataCount().catch(() => 0)
      if (old > 0) {
        if (confirm(`This phone has ${old} workout(s) from before accounts existed. Move them into “${account.username}”?`)) {
          toast(`Moved ${await adoptOldData()} workouts into your account`)
        } else if (confirm('Delete those old workouts from this phone? (Cancel keeps them and asks again next time.)')) {
          await discardOldData()
        }
      }
    })()
    prepared.set(account.userKey, p)
  }
  return p
}

export default function App() {
  const [theme, setTheme] = useState<ThemePref>(() => (localStorage.getItem('theme') as ThemePref) || 'system')
  const [account, setAccount] = useState<Account | null>(storedAccount)
  const [readyFor, setReadyFor] = useState<string>()

  useEffect(() => {
    applyTheme(theme)
    localStorage.setItem('theme', theme)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme(theme)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])

  // Open this user's local data, offer to move pre-account data in, start syncing.
  useEffect(() => {
    if (!account) return
    let cancelled = false
    ;(async () => {
      await prepare(account)
      if (cancelled) return
      setReadyFor(account.userKey)
      await startSync(account.userKey, await dataKeyFor(account.userKey))
    })()
    return () => {
      cancelled = true
      stopSync()
    }
  }, [account])

  if (!account) return <Login onDone={setAccount} />
  if (readyFor !== account.userKey) return <div className="app" />

  async function logout() {
    stopSync()
    await signOutDevice(account!.userKey)
    await deleteUserDb(account!.userKey)
    prepared.delete(account!.userKey)
    setReadyFor(undefined)
    setAccount(null)
  }

  return (
    <Main
      key={account.userKey}
      account={account}
      theme={theme}
      onTheme={setTheme}
      onAccount={setAccount}
      onLogout={logout}
    />
  )
}

function Main(props: {
  account: Account
  theme: ThemePref
  onTheme: (t: ThemePref) => void
  onAccount: (a: Account) => void
  onLogout: () => void
}) {
  const [tab, setTab] = useState<Tab>('workout')
  const [active, setActive] = useState<Workout>()
  const [showActive, setShowActive] = useState(false)
  const [, tick] = useState(0)

  // An unfinished workout survives closing the app.
  useEffect(() => {
    kvGet<Workout>('active').then((w) => w && setActive(w))
  }, [])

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
      {tab === 'profile' && (
        <ProfileTab
          account={props.account}
          theme={props.theme}
          onTheme={props.onTheme}
          onAccount={props.onAccount}
          onLogout={props.onLogout}
        />
      )}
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
