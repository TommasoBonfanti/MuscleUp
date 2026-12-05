// End-to-end encryption for cloud sync, same idea as the Secret Santa app:
//
//   password ──PBKDF2-SHA256 (600k rounds, per-user salt)──► 512 bits
//                                                            ├─ authSecret → Supabase Auth password
//                                                            └─ dataKey    → AES-256-GCM key for your workouts
//
// Supabase only ever receives authSecret, never the password, so it can't derive dataKey.
// Everything stored in the cloud is ciphertext only you can open.

const enc = new TextEncoder()
const dec = new TextDecoder()
const ITERATIONS = 600_000

export const normalizeUsername = (u: string) => u.trim().toLowerCase()

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

const toB64 = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

/**
 * Supabase needs an email; we derive a private placeholder from the username. The ".invalid"
 * top-level domain is reserved (RFC 2606) and can never receive mail, so no email can ever reach anyone.
 */
export async function emailForUsername(username: string) {
  const h = hex(await crypto.subtle.digest('SHA-256', enc.encode(`muscleup-user:${normalizeUsername(username)}`)))
  return `u-${h.slice(0, 32)}@muscleup.invalid`
}

export async function deriveKeys(username: string, password: string) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`muscleup:v1:${normalizeUsername(username)}`), iterations: ITERATIONS },
      base,
      512
    )
  )
  const authSecret = hex(bits.slice(0, 32))
  // Non-extractable: the key can be used on this device but never read out, not even by scripts.
  const dataKey = await crypto.subtle.importKey('raw', bits.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt'])
  bits.fill(0)
  return { authSecret, dataKey }
}

/** `aad` binds the ciphertext to its row (kind:id), so rows can't be swapped around. */
export async function encryptJson(key: CryptoKey, value: unknown, aad: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, enc.encode(JSON.stringify(value)))
  )
  const out = new Uint8Array(12 + ct.length)
  out.set(iv)
  out.set(ct, 12)
  return toB64(out)
}

export async function decryptJson<T>(key: CryptoKey, b64: string, aad: string): Promise<T> {
  const raw = fromB64(b64)
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12), additionalData: enc.encode(aad) }, key, raw.slice(12))
  return JSON.parse(dec.decode(pt)) as T
}
