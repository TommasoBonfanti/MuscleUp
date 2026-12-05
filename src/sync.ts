import type { Transaction } from 'dexie'
import { useSyncExternalStore } from 'react'
import { supabase } from './auth'
import { decryptJson, encryptJson } from './crypto'
import { db, kvGet, kvSet, setOnLocalChange, type Kind } from './db'

// Background sync: local changes (outbox) → encrypted rows in Supabase, and back.
// The app never waits for this; it works fully offline and catches up later.

export interface SyncStatus {
  state: 'off' | 'idle' | 'syncing' | 'error' | 'offline' | 'needs-login'
  lastSync?: string
  pending: number
  message?: string
}

let status: SyncStatus = { state: 'off', pending: 0 }
const listeners = new Set<() => void>()
const set = (s: Partial<SyncStatus>) => {
  status = { ...status, ...s }
  listeners.forEach((l) => l())
}
export const useSyncStatus = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => status
  )

let userKey = ''
let dataKey: CryptoKey | null = null
let running: Promise<void> | null = null
let again = false
let timer: number | undefined
let interval: number | undefined

const tableOf = (k: Kind) =>
  k === 'workout' ? db.workouts : k === 'exercise' ? db.exercises : k === 'routine' ? db.routines : db.goals
const KINDS: Kind[] = ['exercise', 'routine', 'workout', 'goal']
const PUSH_BATCH = 200
const PULL_PAGE = 500

async function refreshPending() {
  set({ pending: await db.outbox.count() })
}

async function push(uid: string) {
  // Goals are newer than the cloud table: until its "kind" check allows 'goal' (see
  // supabase/schema.sql), they wait in the outbox instead of blocking everything else.
  let skipGoals = false
  for (let round = 0; round < 1000; round++) {
    const entries = await db.outbox.filter((e) => !(skipGoals && e.kind === 'goal')).limit(PUSH_BATCH).toArray()
    if (!entries.length) return
    const rows = await Promise.all(
      entries.map(async (e) => {
        const item = await tableOf(e.kind).get(e.id)
        return {
          user_id: uid,
          kind: e.kind,
          id: e.id,
          deleted: !item,
          ciphertext: item ? await encryptJson(dataKey!, item, `${e.kind}:${e.id}`) : '',
        }
      })
    )
    const { error } = await supabase!.from('items').upsert(rows, { onConflict: 'user_id,kind,id' })
    if (error?.code === '23514' && rows.some((r) => r.kind === 'goal') && !skipGoals) {
      skipGoals = true
      continue
    }
    if (error) throw error
    // Remove only entries that didn't change again while we were uploading.
    await db.transaction('rw', db.outbox, async () => {
      for (const e of entries) {
        const now = await db.outbox.get(e.key)
        if (now && now.t === e.t) await db.outbox.delete(e.key)
      }
    })
    await refreshPending()
  }
}

interface Row {
  kind: Kind
  id: string
  ciphertext: string
  deleted: boolean
  updated_at: string
}

async function pull(uid: string) {
  let since = (await kvGet<string>('pullSince')) ?? '1970-01-01T00:00:00Z'
  let inclusive = false
  let failed = 0
  for (let round = 0; round < 10000; round++) {
    let q = supabase!.from('items').select('kind,id,ciphertext,deleted,updated_at').eq('user_id', uid)
    q = inclusive ? q.gte('updated_at', since) : q.gt('updated_at', since)
    const { data, error } = await q.order('updated_at').limit(PULL_PAGE)
    if (error) throw error
    const rows = (data ?? []) as Row[]
    if (!rows.length) break

    const pendingKeys = new Set(await db.outbox.toCollection().primaryKeys())
    const puts: Record<Kind, unknown[]> = { workout: [], exercise: [], routine: [], goal: [] }
    const dels: Record<Kind, string[]> = { workout: [], exercise: [], routine: [], goal: [] }
    for (const r of rows) {
      if (pendingKeys.has(`${r.kind}:${r.id}`)) continue // our newer local change wins; it gets pushed
      if (r.deleted) dels[r.kind].push(r.id)
      else {
        try {
          puts[r.kind].push(await decryptJson(dataKey!, r.ciphertext, `${r.kind}:${r.id}`))
        } catch {
          failed++
        }
      }
    }
    await db.transaction('rw', [db.workouts, db.exercises, db.routines, db.goals], async (tx) => {
      ;(tx as Transaction & { fromCloud?: boolean }).fromCloud = true // don't echo back to the outbox
      for (const k of KINDS) {
        const t = tableOf(k) as unknown as { bulkPut(x: unknown[]): Promise<unknown>; bulkDelete(x: string[]): Promise<void> }
        if (puts[k].length) await t.bulkPut(puts[k])
        if (dels[k].length) await t.bulkDelete(dels[k])
      }
    })
    since = rows[rows.length - 1].updated_at
    await kvSet('pullSince', since)
    // A full page may end in the middle of a group with the same timestamp: re-read from it.
    inclusive = rows.length === PULL_PAGE
    if (!inclusive) break
  }
  if (failed) throw new Error(`${failed} item(s) couldn't be decrypted`)
}

async function runSync() {
  if (!supabase || !dataKey) return
  if (!navigator.onLine) return set({ state: 'offline' })
  const { data } = await supabase.auth.getSession()
  const uid = data.session?.user.id
  if (!uid || uid !== userKey) return set({ state: 'needs-login', message: 'Log in again to keep syncing.' })
  set({ state: 'syncing', message: undefined })
  try {
    await push(uid)
    await pull(uid)
    const lastSync = new Date().toISOString()
    await kvSet('lastSync', lastSync)
    set({ state: 'idle', lastSync })
  } catch (e) {
    const msg = (e as { message?: string }).message ?? String(e)
    if (/jwt|refresh token|not authenticated/i.test(msg)) set({ state: 'needs-login', message: 'Log in again to keep syncing.' })
    else if (/fetch|network|load failed/i.test(msg)) set({ state: 'offline' })
    else set({ state: 'error', message: msg })
  } finally {
    await refreshPending()
  }
}

/** Runs a sync now (or right after the one in progress). */
export function syncNow(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = runSync().finally(() => {
    running = null
    if (again) {
      again = false
      syncNow()
    }
  })
  return running
}

/** Start background sync for the signed-in user. */
export async function startSync(key: string, dk: CryptoKey | undefined) {
  stopSync()
  userKey = key
  dataKey = dk ?? null
  set({ state: supabase && dk ? 'idle' : 'off', lastSync: await kvGet<string>('lastSync'), message: undefined })
  await refreshPending()
  if (!supabase || !dk) return
  // After a local change: wait a few seconds (batches a whole workout's edits together).
  setOnLocalChange(() => {
    refreshPending()
    clearTimeout(timer)
    timer = window.setTimeout(syncNow, 5000)
  })
  interval = window.setInterval(syncNow, 3 * 60 * 1000)
  window.addEventListener('online', syncNow)
  document.addEventListener('visibilitychange', onVisible)
  syncNow()
}

const onVisible = () => document.visibilityState === 'visible' && syncNow()

export function stopSync() {
  clearTimeout(timer)
  clearInterval(interval)
  window.removeEventListener('online', syncNow)
  document.removeEventListener('visibilitychange', onVisible)
  setOnLocalChange(() => {})
  dataKey = null
  set({ state: 'off', pending: 0 })
}
