import { useRef, useState } from 'react'
import { db, kvGet, kvSet } from './db'
import { exportBackup, importStrong, restoreBackup, saveFile } from './data'
import { fmtNum, workoutVolume } from './stats'
import type { ThemePref } from './types'
import { fmtDate, toast, useLive } from './ui'

export function ProfileTab(props: { theme: ThemePref; onTheme: (t: ThemePref) => void }) {
  const workouts = useLive(() => db.workouts.toArray()) ?? []
  const lastBackup = useLive(() => kvGet<string>('lastBackup'))
  const [busy, setBusy] = useState('')
  const strongInput = useRef<HTMLInputElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)

  const total = workouts.reduce((t, w) => t + workoutVolume(w), 0)
  const first = workouts.reduce<string | undefined>((m, w) => (!m || w.start < m ? w.start : m), undefined)
  const backupOld = workouts.length > 0 && (!lastBackup || Date.now() - new Date(lastBackup).getTime() > 7 * 864e5)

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
      <div className="title">Profile</div>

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

      <input ref={strongInput} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => onStrongFile(e.target.files?.[0])} />
      <input ref={backupInput} type="file" accept=".json,application/json" hidden onChange={(e) => onBackupFile(e.target.files?.[0])} />
    </div>
  )
}
