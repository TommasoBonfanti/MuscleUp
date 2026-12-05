import Dexie from 'dexie'
import { db, getOrCreateExercise } from './db'
import { parseStrongCsv } from './strongImport'
import type { Exercise, Routine, Workout, Goal } from './types'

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
  app: 'lift' | 'muscleup'
  version: 1
  exportedAt: string
  workouts: Workout[]
  exercises: Exercise[]
  routines: Routine[]
  goals?: Goal[]
}

export async function exportBackup(): Promise<string> {
  const backup: Backup = {
    app: 'muscleup',
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts: await db.workouts.toArray(),
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    goals: await db.goals.toArray(),
  }
  return JSON.stringify(backup)
}

/** Merges a backup into the local data (existing items with the same id are overwritten). */
/** Copies workouts/routines into the current user's data, matching exercises by name. */
async function mergeData(exercises: Exercise[], workouts: Workout[], routines: Routine[]) {
  // Only exercises that are actually used come along (no near-duplicates of the library).
  const used = new Set([...workouts, ...routines].flatMap((x) => x.exercises.map((e) => e.exerciseId)))
  const idMap = new Map<string, string>()
  for (const e of exercises) if (used.has(e.id)) idMap.set(e.id, (await getOrCreateExercise(e.name, e.category)).id)
  const fix = (id: string) => idMap.get(id) ?? id
  await db.workouts.bulkPut(workouts.map((w) => ({ ...w, exercises: w.exercises.map((x) => ({ ...x, exerciseId: fix(x.exerciseId) })) })))
  await db.routines.bulkPut(routines.map((r) => ({ ...r, exercises: r.exercises.map((x) => ({ ...x, exerciseId: fix(x.exerciseId) })) })))
}

export async function restoreBackup(text: string) {
  const b = JSON.parse(text) as Backup
  if (!['lift', 'muscleup'].includes(b?.app) || !Array.isArray(b.workouts)) throw new Error('Not a MuscleUp backup file.')
  await mergeData(b.exercises ?? [], b.workouts, b.routines ?? [])
  if (Array.isArray(b.goals)) {
    const names = new Map((b.exercises ?? []).map((e) => [e.id, e.name]))
    for (const g of b.goals) {
      const name = g.exerciseId && names.get(g.exerciseId)
      await db.goals.put(name ? { ...g, exerciseId: (await getOrCreateExercise(name)).id } : g)
    }
  }
  return { workouts: b.workouts.length }
}

// Data saved by the first version of the app (before accounts existed).
const OLD_DB = 'lift'

export async function oldDataCount(): Promise<number> {
  if (!(await Dexie.exists(OLD_DB))) return 0
  const old = new Dexie(OLD_DB)
  await old.open()
  const n = old.tables.some((t) => t.name === 'workouts') ? await old.table('workouts').count() : 0
  old.close()
  return n
}

/** Moves the pre-account data on this device into the signed-in account, then removes the old copy. */
export async function adoptOldData(): Promise<number> {
  const old = new Dexie(OLD_DB)
  await old.open()
  const [exercises, workouts, routines] = await Promise.all(
    ['exercises', 'workouts', 'routines'].map((t) => (old.tables.some((x) => x.name === t) ? old.table(t).toArray() : []))
  )
  old.close()
  await mergeData(exercises as Exercise[], workouts as Workout[], routines as Routine[])
  await Dexie.delete(OLD_DB)
  return workouts.length
}

export async function discardOldData() {
  await Dexie.delete(OLD_DB)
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
