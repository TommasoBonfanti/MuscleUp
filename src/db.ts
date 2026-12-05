import Dexie, { type Table, type Transaction } from 'dexie'
import { CATALOG, CATALOG_VERSION } from './catalog'
import type { Exercise, Goal, Routine, Workout } from './types'

export type Kind = 'workout' | 'exercise' | 'routine' | 'goal'
export interface OutboxEntry {
  key: string // `${kind}:${id}`
  kind: Kind
  id: string
  t: number // bumped on every change, so a change made during a push isn't lost
}

// One local database per user, on the device (IndexedDB). It works fully offline;
// sync.ts copies changes (encrypted) to the cloud in the background.
class UserDB extends Dexie {
  workouts!: Table<Workout, string>
  exercises!: Table<Exercise, string>
  routines!: Table<Routine, string>
  goals!: Table<Goal, string>
  kv!: Table<{ key: string; value: unknown }, string>
  outbox!: Table<OutboxEntry, string>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      workouts: 'id, start',
      exercises: 'id, name',
      routines: 'id',
      kv: 'key',
      outbox: 'key',
    })
    this.version(2).stores({ goals: 'id' })
    this.trackChanges()
  }

  /** Records every local change in the outbox (except changes that came from the cloud). */
  private trackChanges() {
    const pending = new WeakMap<Transaction, Map<string, OutboxEntry>>()
    const note = (kind: Kind, id: string, tx: Transaction) => {
      if ((tx as Transaction & { fromCloud?: boolean }).fromCloud || !id) return
      let m = pending.get(tx)
      if (!m) {
        m = new Map()
        pending.set(tx, m)
        tx.on('complete', () => {
          const entries = [...m!.values()].map((e) => ({ ...e, t: Date.now() }))
          this.outbox.bulkPut(entries).then(() => onLocalChange?.())
        })
      }
      m.set(`${kind}:${id}`, { key: `${kind}:${id}`, kind, id, t: 0 })
    }
    const tables: [Table<{ id: string }, string>, Kind][] = [
      [this.workouts, 'workout'],
      [this.exercises, 'exercise'],
      [this.routines, 'routine'],
      [this.goals, 'goal'],
    ]
    for (const [table, kind] of tables) {
      table.hook('creating', (pk, obj, tx) => note(kind, (pk as string) ?? obj.id, tx))
      table.hook('updating', (_mods, pk, _obj, tx) => void note(kind, pk as string, tx))
      table.hook('deleting', (pk, _obj, tx) => note(kind, pk as string, tx))
    }
  }
}

/** The signed-in user's database. Set by openUserDb() before the main UI renders. */
export let db: UserDB = undefined as unknown as UserDB

let onLocalChange: (() => void) | undefined
export const setOnLocalChange = (fn: () => void) => (onLocalChange = fn)

export const dbNameFor = (userKey: string) => `muscleup-${userKey}`

export async function openUserDb(userKey: string) {
  if (db?.name === dbNameFor(userKey) && db.isOpen()) return db
  db?.close()
  db = new UserDB(dbNameFor(userKey))
  await db.open()
  await seedCatalog()
  return db
}

export async function deleteUserDb(userKey: string) {
  if (db?.name === dbNameFor(userKey)) db.close()
  await Dexie.delete(dbNameFor(userKey))
}

export const uid = () => crypto.randomUUID()

/**
 * Exercise ids come from the name ("Bench Press (Barbell)" → "bench-press-barbell"),
 * so the same exercise has the same id on every device and in every import.
 */
export function exerciseId(name: string): string {
  const slug = name.trim().toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (slug) return slug
  let h = 0
  for (const c of name.trim().toLowerCase()) h = (Math.imul(31, h) + c.codePointAt(0)!) | 0
  return `x${(h >>> 0).toString(36)}`
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await db.kv.get(key))?.value as T | undefined
}
export async function kvSet(key: string, value: unknown) {
  await db.kv.put({ key, value })
}
export async function kvDel(key: string) {
  await db.kv.delete(key)
}

/** Find an exercise by name or create it. */
export async function getOrCreateExercise(name: string, category?: string): Promise<Exercise> {
  const clean = name.trim().replace(/\s+/g, ' ')
  const id = exerciseId(clean)
  const found = await db.exercises.get(id)
  if (found) return found
  const ex: Exercise = { id, name: clean, category }
  await db.exercises.put(ex)
  return ex
}

/** Adds library exercises the user doesn't have yet (never touches their own ones). */
async function seedCatalog() {
  if (((await kvGet<number>('catalogVersion')) ?? 0) >= CATALOG_VERSION) return
  await db.transaction('rw', db.exercises, db.kv, async (tx) => {
    // Library exercises are identical everywhere, so they don't need to be synced.
    ;(tx as Transaction & { fromCloud?: boolean }).fromCloud = true
    const have = new Set(await db.exercises.toCollection().primaryKeys())
    await db.exercises.bulkAdd(CATALOG.filter((e) => !have.has(exerciseId(e.name))).map((e) => ({ id: exerciseId(e.name), ...e })))
    await db.kv.put({ key: 'catalogVersion', value: CATALOG_VERSION })
  })
}
