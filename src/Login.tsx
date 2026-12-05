import { useState, type FormEvent } from 'react'
import { AuthError, MIN_PASSWORD, authenticate, cloudEnabled, type Account } from './auth'

export function Login(props: { onDone: (a: Account) => void; username?: string; title?: string }) {
  const [mode, setMode] = useState<'login' | 'create'>('login')
  const [username, setUsername] = useState(props.username ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const create = mode === 'create'

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (create && password !== confirm) return setError("The passwords don't match.")
    setBusy(true)
    try {
      props.onDone(await authenticate(username, password, create))
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen login">
      <img src="./icon.svg" alt="" width={72} height={72} style={{ borderRadius: 16 }} />
      <div className="title" style={{ margin: '14px 0 4px' }}>{props.title ?? 'MuscleUp'}</div>
      <div className="mut" style={{ marginBottom: 22 }}>
        {props.username ? 'Your session expired. Enter your password to keep syncing.' : 'Track your training. Your data is encrypted before it leaves your phone.'}
      </div>

      {!props.username && (
        <div className="seg" style={{ marginBottom: 16 }}>
          <button type="button" className={!create ? 'on' : ''} onClick={() => setMode('login')}>Log in</button>
          <button type="button" className={create ? 'on' : ''} onClick={() => setMode('create')}>Create account</button>
        </div>
      )}

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <input
          className="field"
          placeholder="Username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          value={username}
          disabled={!!props.username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className="field"
          type="password"
          placeholder={create ? `Password (at least ${MIN_PASSWORD} characters)` : 'Password'}
          autoComplete={create ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {create && (
          <input
            className="field"
            type="password"
            placeholder="Repeat password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        )}
        {error && <div style={{ color: 'var(--red)', fontSize: 14 }}>{error}</div>}
        <button className="btn btn-primary" disabled={busy} style={{ marginTop: 4, opacity: busy ? 0.6 : 1 }}>
          {busy ? 'Securing…' : create ? 'Create account' : 'Log in'}
        </button>
      </form>

      {create && (
        <div className="mut small" style={{ marginTop: 14 }}>
          No email needed. There's no “forgot password”: your password is also the key that encrypts your data, so nobody
          (not even the app owner) can reset it. Use a password manager or a passphrase you'll remember.
        </div>
      )}
      {!cloudEnabled && (
        <div className="banner" style={{ marginTop: 16 }}>
          Cloud sync isn't configured in this build: data stays on this device only.
        </div>
      )}
    </div>
  )
}
