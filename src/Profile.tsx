import { useRef, useState } from 'react'
import { Bars, MuscleBars, Sparkline } from './charts'
import { ExerciseDetail } from './Exercises'
import { ExercisePicker } from './ExercisePicker'
import { GoalsPanel } from './Goals'
import { YearReview } from './YearReview'
import { defaultKeyLifts, perWeek, recentRecords, weekStreak, weeklyMuscleSets, workoutsPerMonth } from './insights'
import { bestOf, fmtNum, liftSessions, withRecords } from './stats'
import type { Exercise, Workout } from './types'
import { dataKeyFor, type Account } from './auth'
import { db, kvGet, kvSet } from './db'
import { Login } from './Login'
import { startSync, syncNow, useSyncStatus, type SyncStatus } from './sync'
import { exportBackup, importStrong, restoreBackup, saveFile } from './data'
import type { ThemePref } from './types'
import { Icon, Sheet, fmtDate, toast, useLive } from './ui'

function syncLabel(s: SyncStatus) {
  return { off: 'Not syncing', idle: 'Up to date', syncing: 'Syncing…', error: "Sync didn't work", offline: 'Offline: will sync later', 'needs-login': 'Log in again to sync' }[s.state]
}

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  return fmtDate(iso)
}

type ProfileProps = {
  account: Account
  theme: ThemePref
  onTheme: (t: ThemePref) => void
  onAccount: (a: Account) => void
  onLogout: () => void
}

function Settings(props: ProfileProps & { onClose: () => void }) {
  const workouts = useLive(() => db.workouts.toArray()) ?? []
  const lastBackup = useLive(() => kvGet<string>('lastBackup'))
  const sync = useSyncStatus()
  const [relogin, setRelogin] = useState(false)
  const [busy, setBusy] = useState('')
  const strongInput = useRef<HTMLInputElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)

  // With cloud sync working, the manual-backup reminder isn't needed.
  const backupOld =
    sync.state === 'off' && workouts.length > 0 && (!lastBackup || Date.now() - new Date(lastBackup).getTime() > 7 * 864e5)

  async function logout() {
    const warn =
      sync.state === 'off'
        ? 'Log out? Cloud sync is off, so ALL workouts on this device will be deleted. Make a backup first!'
        : sync.pending > 0
          ? `Log out? ${sync.pending} change(s) haven't reached the cloud yet and will be lost.`
          : 'Log out? Your data stays safe in the cloud; it is removed from this device until you log in again.'
    if (confirm(warn)) props.onLogout()
  }

  if (relogin) {
    return (
      <Sheet title="Log in again" left={<button className="link" onClick={() => setRelogin(false)}>Cancel</button>}>
        <Login
          username={props.account.username}
          title="Log in again"
          onDone={(a) => {
            setRelogin(false)
            if (a.userKey === props.account.userKey) {
              dataKeyFor(a.userKey).then((k) => startSync(a.userKey, k))
            } else props.onAccount(a)
          }}
        />
      </Sheet>
    )
  }

  async function onStrongFile(f?: File) {
    if (!f) return
    setBusy('Importing…')
    try {
      const r = await importStrong(await f.text())
      toast(`Imported ${r.added} workouts${r.alreadyThere ? ` (${r.alreadyThere} already there)` : ''}`)
    } catch (e) {
      alert(`Import failed: ${(e as Error).message}`)
    } finally {
      setBusy('')
      if (strongInput.current) strongInput.current.value = ''
    }
  }

  async function onBackupFile(f?: File) {
    if (!f) return
    if (!confirm('Restore this backup? Workouts in it will be added or overwritten.')) return
    try {
      const r = await restoreBackup(await f.text())
      toast(`Restored ${r.workouts} workouts`)
    } catch (e) {
      alert(`Restore failed: ${(e as Error).message}`)
    } finally {
      if (backupInput.current) backupInput.current.value = ''
    }
  }

  async function backup() {
    const day = new Date().toISOString().slice(0, 10)
    await saveFile(`lift-backup-${day}.json`, await exportBackup())
    await kvSet('lastBackup', new Date().toISOString())
  }

  return (
    <Sheet title="Settings" left={<button className="link" onClick={props.onClose}>Done</button>}>

      {backupOld && (
        <div className="banner">
          {lastBackup ? `Last backup: ${fmtDate(lastBackup)}.` : 'You have never made a backup.'} Your data lives only on this
          phone. <button className="link" onClick={backup}>Back up now</button>
        </div>
      )}

      <div className="h2" style={{ marginTop: 4 }}>Account</div>
      <div className="kv"><span className="mut">Username</span><span className="strong">{props.account.username}</span></div>
      <div className="kv" style={{ display: 'block' }}>
        <div className="row between">
          <span>
            <span className={`dot ${sync.state}`} />
            {syncLabel(sync)}
          </span>
          {['idle', 'error', 'offline'].includes(sync.state) && (
            <button className="link small" onClick={() => syncNow()}>Sync now</button>
          )}
          {sync.state === 'needs-login' && (
            <button className="link small" onClick={() => setRelogin(true)}>Log in</button>
          )}
        </div>
        <div className="mut small" style={{ marginTop: 6 }}>
          {sync.state === 'off'
            ? 'Data is only on this device.'
            : `${sync.pending ? `${sync.pending} change(s) waiting. ` : ''}${sync.lastSync ? `Last synced ${timeAgo(sync.lastSync)}.` : ''} End-to-end encrypted.`}
          {sync.state === 'error' && sync.message ? ` ${sync.message}` : ''}
        </div>
      </div>

      <div className="h2">Appearance</div>
      <div className="seg">
        {(['system', 'light', 'dark'] as ThemePref[]).map((t) => (
          <button key={t} className={props.theme === t ? 'on' : ''} onClick={() => props.onTheme(t)}>
            {t === 'system' ? 'Automatic' : t === 'light' ? 'Light' : 'Dark'}
          </button>
        ))}
      </div>

      <div className="h2">Your data</div>
      <button className="btn btn-soft" onClick={() => strongInput.current?.click()} disabled={!!busy}>
        {busy || 'Import from Strong (CSV)'}
      </button>
      <div className="mut small" style={{ margin: '6px 0 16px' }}>
        In Strong: Settings → Export Data. Importing the same file twice won't create duplicates.
      </div>
      <button className="btn btn-soft" onClick={backup}>Back up (save JSON file)</button>
      <div className="mut small" style={{ margin: '6px 0 16px' }}>
        {lastBackup ? `Last backup ${fmtDate(lastBackup)}. ` : ''}Save it to Files → iCloud Drive.
      </div>
      <button className="btn btn-soft" onClick={() => backupInput.current?.click()}>Restore from backup</button>

      <button className="btn btn-danger" style={{ marginTop: 28 }} onClick={logout}>Log out</button>

      <input ref={strongInput} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => onStrongFile(e.target.files?.[0])} />
      <input ref={backupInput} type="file" accept=".json,application/json" hidden onChange={(e) => onBackupFile(e.target.files?.[0])} />
    </Sheet>
  )
}

/* ---------- Profile: your training at a glance ---------- */

export function ProfileTab(props: ProfileProps) {
  const workouts = useLive(() => db.workouts.toArray()) ?? []
  const exercises = useLive(() => db.exercises.toArray()) ?? []
  const saved = useLive(() => kvGet<string[]>('keyLifts'))
  const sync = useSyncStatus()
  const [settings, setSettings] = useState(false)
  const [review, setReview] = useState(false)
  const [editing, setEditing] = useState(false)
  const [picking, setPicking] = useState(false)
  const [open, setOpen] = useState<Exercise>()

  const exMap = new Map(exercises.map((e) => [e.id, e]))
  const nameOf = (id: string) => exMap.get(id)?.name ?? ''
  const keyLifts = (saved ?? defaultKeyLifts(workouts, exercises)).filter((id) => exMap.has(id))
  const setKeyLifts = (ids: string[]) => kvSet('keyLifts', ids)

  const thisYear = workouts.filter((w) => new Date(w.start).getFullYear() === new Date().getFullYear()).length
  const months = workoutsPerMonth(workouts, 24)
  const avgMonth = months.reduce((a, b) => a + b.v, 0) / months.length
  const muscles = weeklyMuscleSets(workouts, nameOf)
  const records = recentRecords(workouts, 6)
  const syncProblem = ['error', 'needs-login', 'offline'].includes(sync.state)

  return (
    <div className="screen">
      <div className="head">
        <div className="title">{props.account.username}</div>
        <button className="icon-btn" aria-label="Settings" onClick={() => setSettings(true)}>{Icon.gear}</button>
      </div>
      {syncProblem && (
        <button className="banner" style={{ display: 'block', textAlign: 'left', width: '100%' }} onClick={() => setSettings(true)}>
          <span className={`dot ${sync.state}`} />
          {sync.state === 'needs-login' ? 'Log in again to keep syncing' : sync.state === 'offline' ? 'Offline: changes will sync later' : "Sync didn't work. Tap for details"}
        </button>
      )}

      {workouts.length === 0 ? (
        <div className="mut">Your stats show up here once you've logged workouts. To bring in your Strong history, open Settings (top right).</div>
      ) : (
        <>
          <div className="stats">
            <div><div className="v">{workouts.length}</div><div className="k">Workouts</div></div>
            <div><div className="v">{thisYear}</div><div className="k">This year</div></div>
            <div><div className="v">{fmtNum(perWeek(workouts, 12))}</div><div className="k">Per week</div></div>
            <div><div className="v">{weekStreak(workouts)}</div><div className="k">Week streak</div></div>
          </div>

          <GoalsPanel workouts={workouts} exMap={exMap} />

          <div className="row between" style={{ marginTop: 30, marginBottom: 10 }}>
            <div className="h2" style={{ margin: 0 }}>Key lifts</div>
            <button className="link small" onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit'}</button>
          </div>
          <div className="tiles">
            {keyLifts.map((id, i) => (
              <KeyLift
                key={id}
                ex={exMap.get(id)!}
                workouts={workouts}
                editing={editing}
                onOpen={() => setOpen(exMap.get(id))}
                onRemove={() => setKeyLifts(keyLifts.filter((_, j) => j !== i))}
              />
            ))}
            {editing && (
              <button className="tile mut" style={{ minHeight: 96, textAlign: 'center' }} onClick={() => setPicking(true)}>+ Add lift</button>
            )}
          </div>
          {keyLifts.length === 0 && !editing && <div className="mut small">Tap Edit to pick the lifts you want to follow.</div>}

          <div className="h2">Workouts per month</div>
          <Bars bars={months} avg={avgMonth} />

          <div className="h2">Sets per muscle · last 4 weeks</div>
          <MuscleBars rows={muscles} />
          <div className="mut small" style={{ marginTop: 8 }}>
            Hard sets per week, warm-ups excluded; helper muscles count half. Studies on muscle growth point to roughly 10–20 hard
            sets per muscle per week, spread over about 2 days.
          </div>

          <button className="list-item row between" style={{ marginTop: 22, borderTop: '1px solid var(--line)' }} onClick={() => setReview(true)}>
            <span style={{ fontWeight: 500 }}>Year in review</span>
            <span className="mut">{Icon.right}</span>
          </button>

          {records.length > 0 && (
            <>
              <div className="h2">Recent records</div>
              {records.map((r) => (
                <button key={r.date + r.exerciseId} className="list-item" onClick={() => setOpen(exMap.get(r.exerciseId))}>
                  <div className="row between">
                    <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nameOf(r.exerciseId)}</span>
                    <span className="strong" style={{ flex: 'none' }}>{fmtNum(r.weight)} kg × {r.reps}</span>
                  </div>
                  <div className="row between mut small" style={{ marginTop: 2 }}>
                    <span>{fmtDate(r.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <span>+{fmtNum(r.weight - r.previous)} kg</span>
                  </div>
                </button>
              ))}
            </>
          )}
        </>
      )}

      {review && <YearReview workouts={workouts} exMap={exMap} onClose={() => setReview(false)} />}
      {settings && <Settings {...props} onClose={() => setSettings(false)} />}
      {open && <ExerciseDetail ex={open} onClose={() => setOpen(undefined)} />}
      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false)
            if (!keyLifts.includes(ex.id)) setKeyLifts([...keyLifts, ex.id])
          }}
        />
      )}
    </div>
  )
}

function KeyLift(props: { ex: Exercise; workouts: Workout[]; editing: boolean; onOpen: () => void; onRemove: () => void }) {
  const sessions = liftSessions(props.workouts, props.ex.id)
  const heaviest = bestOf(sessions, 'top')
  const reps = bestOf(sessions, 'bestReps')
  const metric = heaviest ? 'top' : 'bestReps'
  const best = heaviest ?? reps
  return (
    <button className="tile" style={{ position: 'relative' }} onClick={props.editing ? props.onRemove : props.onOpen}>
      {props.editing && <span className="mut" style={{ position: 'absolute', top: 8, right: 10 }}>✕</span>}
      <div className="n">{props.ex.name}</div>
      {best ? (
        <>
          <div className="v">
            {heaviest ? `${fmtNum(heaviest.top)}` : reps!.bestReps}
            <small>{heaviest ? `kg × ${heaviest.topReps}` : 'reps'}</small>
          </div>
          <div className="mut small">{fmtDate(best.date, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
          <Sparkline pts={withRecords(sessions, metric)} />
        </>
      ) : (
        <div className="mut small" style={{ marginTop: 6 }}>No sets yet</div>
      )}
    </button>
  )
}
