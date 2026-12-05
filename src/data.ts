import { db, getOrCreateExercise } from './db'
import { parseStrongCsv } from './strongImport'
import type { Exercise, Routine, Workout } from './types'

export async function importStrong(text: string) {
  const { workouts, skipped } = parseStrongCsv(text)
  const existing = new Set(await db.workouts.toCollection().primaryKeys())
  const cache = new Map<string, Exercise>()
  const toAdd: Workout[] = []

  for (const pw of workouts) {
    if (existing.has(pw.key)) continue
    const exercises = []
    for (const e of pw.exercises) {
      let ex = cache.get(e.name.toLowerCase())
      if (!ex) {
        ex = await getOrCreateExercise(e.name)
        cache.set(e.name.toLowerCase(), ex)
      }
      exercises.push({ exerciseId: ex.id, notes: e.notes, sets: e.sets })
    }
    toAdd.push({ id: pw.key, name: pw.name, start: pw.start, durationSec: pw.durationSec, notes: pw.notes, exercises, source: 'strong' })
  }
  await db.workouts.bulkAdd(toAdd)
  return { added: toAdd.length, alreadyThere: workouts.length - toAdd.length, skippedRows: skipped }
}

interface Backup {
  app: 'lift'
  version: 1
  exportedAt: string
  workouts: Workout[]
  exercises: Exercise[]
  routines: Routine[]
}

export async function exportBackup(): Promise<string> {
  const backup: Backup = {
    app: 'lift',
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts: await db.workouts.toArray(),
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
  }
  return JSON.stringify(backup)
}

/** Merges a backup into the local data (existing items with the same id are overwritten). */
export async function restoreBackup(text: string) {
  const b = JSON.parse(text) as Backup
  if (b?.app !== 'lift' || !Array.isArray(b.workouts)) throw new Error('Not a Lift backup file.')
  await db.transaction('rw', db.workouts, db.exercises, db.routines, async () => {
    // Exercise names are unique: if the name already exists locally, reuse the local id.
    const idMap = new Map<string, string>()
    const newExercises: Exercise[] = []
    for (const e of b.exercises) {
      const clash = await db.exercises.where('name').equals(e.name).first()
      if (clash && clash.id !== e.id) idMap.set(e.id, clash.id)
      else newExercises.push(e)
    }
    const fix = (id: string) => idMap.get(id) ?? id
    await db.exercises.bulkPut(newExercises)
    await db.workouts.bulkPut(
      b.workouts.map((w) => ({ ...w, exercises: w.exercises.map((x) => ({ ...x, exerciseId: fix(x.exerciseId) })) }))
    )
    await db.routines.bulkPut(
      (b.routines ?? []).map((r) => ({ ...r, exercises: r.exercises.map((x) => ({ ...x, exerciseId: fix(x.exerciseId) })) }))
    )
  })
  return { workouts: b.workouts.length }
}

/** Save a text file: share sheet on iPhone (→ Files / iCloud Drive), download elsewhere. */
export async function saveFile(name: string, text: string, type = 'application/json') {
  const file = new File([text], name, { type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
