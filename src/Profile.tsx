import { useRef, useState } from 'react'
import { dataKeyFor, type Account } from './auth'
import { db, kvGet, kvSet } from './db'
import { Login } from './Login'
import { startSync, syncNow, useSyncStatus, type SyncStatus } from './sync'
import { exportBackup, importStrong, restoreBackup, saveFile } from './data'
import { fmtNum, workoutVolume } from './stats'
import type { ThemePref } from './types'
import { fmtDate, toast, useLive } from './ui'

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

export function ProfileTab(props: {
  account: Account
  theme: ThemePref
  onTheme: (t: ThemePref) => void
  onAccount: (a: Account) => void
  onLogout: () => void
}) {
  const workouts = useLive(() => db.workouts.toArray()) ?? []
  const lastBackup = useLive(() => kvGet<string>('lastBackup'))
  const sync = useSyncStatus()
  const [relogin, setRelogin] = useState(false)
  const [busy, setBusy] = useState('')
  const strongInput = useRef<HTMLInputElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)

  const total = workouts.reduce((t, w) => t + workoutVolume(w), 0)
  const first = workouts.reduce<string | undefined>((m, w) => (!m || w.start < m ? w.start : m), undefined)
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
      <div className="app">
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
        <button className="btn btn-danger" onClick={() => setRelogin(false)}>Cancel</button>
      </div>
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
    <div className="screen">
      <div className="title">{props.account.username}</div>

      {backupOld && (
        <div className="banner">
          {lastBackup ? `Last backup: ${fmtDate(lastBackup)}.` : 'You have never made a backup.'} Your data lives only on this
          phone. <button className="link" onClick={backup}>Back up now</button>
        </div>
      )}

      <div className="card row" style={{ justifyContent: 'space-around', textAlign: 'center' }}>
        <div><div style={{ fontSize: 22, fontWeight: 700 }}>{workouts.length}</div><div className="mut small">Workouts</div></div>
        <div><div style={{ fontSize: 22, fontWeight: 700 }}>{fmtNum(total / 1000, 0)} t</div><div className="mut small">Lifted</div></div>
        <div><div style={{ fontSize: 22, fontWeight: 700 }}>{first ? new Date(first).getFullYear() : '–'}</div><div className="mut small">Since</div></div>
      </div>

      <div className="h2">Cloud sync</div>
      <div className="card">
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
      <div className="mut small" style={{ margin: '6px 2px 14px' }}>
        In Strong: Settings → Export Data. Importing the same file twice won't create duplicates.
      </div>
      <button className="btn btn-soft" onClick={backup}>Back up (save JSON file)</button>
      <div className="mut small" style={{ margin: '6px 2px 14px' }}>
        {lastBackup ? `Last backup ${fmtDate(lastBackup)}. ` : ''}Save it to Files → iCloud Drive.
      </div>
      <button className="btn btn-soft" onClick={() => backupInput.current?.click()}>Restore from backup</button>

      <button className="btn btn-danger" style={{ marginTop: 28 }} onClick={logout}>Log out</button>

      <input ref={strongInput} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => onStrongFile(e.target.files?.[0])} />
      <input ref={backupInput} type="file" accept=".json,application/json" hidden onChange={(e) => onBackupFile(e.target.files?.[0])} />
    </div>
  )
}
