import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import Dexie, { type Table } from 'dexie'
import { deriveKeys, emailForUsername, normalizeUsername } from './crypto'
import { exerciseId } from './db'

// Supabase URL + publishable ("anon") key. These are designed to be public: Row Level
// Security on the database is what protects the data. They come from .env.local (dev)
// or GitHub repository variables (deploy). NEVER put the service_role key here.
// Accepts the full URL or just the project id ("abcd1234" → https://abcd1234.supabase.co).
const rawUrl = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').trim()
const URL = rawUrl && (/^https?:\/\//.test(rawUrl) ? rawUrl.replace(/\/+$/, '') : `https://${rawUrl}.supabase.co`)
const KEY = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '').trim()

export const cloudEnabled = !!(URL && KEY)

export const supabase: SupabaseClient | null = cloudEnabled
  ? createClient(URL!, KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'muscleup-auth' },
    })
  : null

export const MIN_PASSWORD = 10
export const USERNAME_RE = /^[a-z0-9._-]{3,24}$/

export interface Account {
  username: string // as typed, for display
  userKey: string // Supabase user id (or "local-…" when no cloud is configured)
}

// The unlocked data key stays on this device only, stored as a non-extractable CryptoKey.
class KeyStore extends Dexie {
  keys!: Table<{ userKey: string; key: CryptoKey }, string>
  constructor() {
    super('muscleup-keys')
    this.version(1).stores({ keys: 'userKey' })
  }
}
const keystore = new KeyStore()

const ACCOUNT_KEY = 'muscleup-account'

export function storedAccount(): Account | null {
  try {
    const a = JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? 'null') as Account | null
    return a?.userKey && a.username ? a : null
  } catch {
    return null
  }
}

export async function dataKeyFor(userKey: string) {
  return (await keystore.keys.get(userKey))?.key
}

export class AuthError extends Error {}

function check(username: string, password: string, creating: boolean) {
  const u = normalizeUsername(username)
  if (!USERNAME_RE.test(u)) throw new AuthError('Usernames are 3–24 characters: letters, numbers, dot, dash or underscore.')
  if (creating && password.length < MIN_PASSWORD) throw new AuthError(`Your password needs at least ${MIN_PASSWORD} characters.`)
  if (!password) throw new AuthError('Enter your password.')
  return u
}

function friendly(e: { message?: string; status?: number; code?: string }): AuthError {
  console.warn('auth error', e.code, e.message)
  const m = e.message ?? ''
  // Supabase only sends emails when "Confirm email" is on; we never want emails sent.
  if (e.code === 'over_email_send_rate_limit' || /email rate limit/i.test(m))
    return new AuthError('Server setup issue: "Confirm email" must be turned off in Supabase.')
  if (/invalid login credentials/i.test(m)) return new AuthError('Wrong username or password.')
  if (/already registered|already exists/i.test(m)) return new AuthError('That username is taken. Pick another one.')
  if (e.status === 429 || /rate limit/i.test(m)) return new AuthError('Too many attempts. Wait a minute and try again.')
  if (/signups? not allowed|disabled/i.test(m)) return new AuthError('New accounts are switched off on the server.')
  if (/email not confirmed/i.test(m)) return new AuthError('Server setup issue: "Confirm email" must be turned off in Supabase.')
  if (/fetch|network|load failed/i.test(m)) return new AuthError("Can't reach the server. Check your connection.")
  return new AuthError('Something went wrong. Try again.')
}

/** Creates an account (create = true) or logs in. The password never leaves this function. */
export async function authenticate(username: string, password: string, create: boolean): Promise<Account> {
  const u = check(username, password, create)
  const { authSecret, dataKey } = await deriveKeys(u, password)

  let userKey: string
  if (!supabase) {
    userKey = `local-${exerciseId(u)}` // dev mode without a server
  } else {
    const email = await emailForUsername(u)
    await supabase.auth.signOut({ scope: 'local' })
    const res = create
      ? await supabase.auth.signUp({ email, password: authSecret })
      : await supabase.auth.signInWithPassword({ email, password: authSecret })
    if (res.error) throw friendly(res.error)
    if (!res.data.session) throw new AuthError('Server setup issue: "Confirm email" must be turned off in Supabase.')
    userKey = res.data.session.user.id
  }

  await keystore.keys.put({ userKey, key: dataKey })
  const account = { username: username.trim(), userKey }
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account))
  return account
}

/** Forgets the account on this device (the caller deletes the local data). */
export async function signOutDevice(userKey: string) {
  await keystore.keys.delete(userKey)
  localStorage.removeItem(ACCOUNT_KEY)
  await supabase?.auth.signOut({ scope: 'local' })
}

/** True if we hold a valid cloud session for this account. */
export async function hasCloudSession(userKey: string) {
  if (!supabase) return false
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id === userKey
}
