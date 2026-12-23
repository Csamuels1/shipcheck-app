import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, ArrowRight, Check, CircleCheck } from 'lucide-react'
import type { SignUpResult } from '../hooks/useAuth'
import '../styles/auth.css'

const rememberedEmailKey = 'shipcheck.auth.email'

type AuthViewProps = {
  initialMode?: 'signin' | 'signup'
  authError: string
  authLoading: boolean
  notice?: string
  onNavigate?: (path: string) => void
  onGoogle?: () => Promise<void>
  onResetPassword: (email: string) => Promise<void>
  onSignIn: (email: string, password: string) => Promise<boolean>
  onSignUp: (name: string, email: string, password: string) => Promise<SignUpResult>
}

type PasswordCredentialConstructor = new (data: { id: string; password: string; name?: string }) => Credential

/** Ask Chromium browsers to save the login explicitly. Other browsers rely on the form's autocomplete hints. */
function offerToSaveCredential(email: string, password: string, name?: string) {
  const Ctor = (window as unknown as { PasswordCredential?: PasswordCredentialConstructor }).PasswordCredential
  if (!Ctor || !navigator.credentials?.store) return
  navigator.credentials.store(new Ctor({ id: email, password, name: name || undefined })).catch(() => {})
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export function AuthView({ initialMode = 'signup', authError, authLoading, notice = '', onNavigate, onGoogle, onResetPassword, onSignIn, onSignUp }: AuthViewProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState(() => localStorage.getItem(rememberedEmailKey) ?? '')
  const [password, setPassword] = useState('')
  const [localError, setLocalError] = useState('')
  const [successMessage, setSuccessMessage] = useState<{ title: string; body: string } | null>(null)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)
  const [resetError, setResetError] = useState('')
  const [resetSentEmail, setResetSentEmail] = useState('')
  const [canResend, setCanResend] = useState(false)

  useEffect(() => {
    if (!resetSentEmail) return

    const timer = window.setTimeout(() => setCanResend(true), 30000)
    return () => window.clearTimeout(timer)
  }, [resetSentEmail])

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next)
    setLocalError('')
    if (next === 'signup') setSuccessMessage(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLocalError('')
    setResetError('')
    setSuccessMessage(null)

    const trimmedEmail = email.trim()

    if (!trimmedEmail || !password.trim()) {
      setLocalError('Enter your email and password to continue.')
      return
    }

    if (mode === 'signup' && !name.trim()) {
      setLocalError('Enter your name so ShipCheck can create your workspace.')
      return
    }

    localStorage.setItem(rememberedEmailKey, trimmedEmail)

    if (mode === 'signup') {
      const result = await onSignUp(name.trim(), trimmedEmail, password)

      if (result === 'signed-in') {
        offerToSaveCredential(trimmedEmail, password, name.trim())
        return
      }

      if (result === 'confirm-email') {
        offerToSaveCredential(trimmedEmail, password, name.trim())
        setMode('signin')
        setPassword('')
        setSuccessMessage({
          title: 'Account created',
          body: `We sent a confirmation link to ${trimmedEmail}. Open it to verify your email, then log in below.`,
        })
        return
      }

      if (result === 'exists') {
        setMode('signin')
        setPassword('')
        setSuccessMessage({
          title: 'You already have an account',
          body: `${trimmedEmail} is already registered. Log in below, or use the reset link if you forgot your password.`,
        })
      }
      return
    }

    const ok = await onSignIn(trimmedEmail, password)
    if (ok) offerToSaveCredential(trimmedEmail, password)
  }

  const continueWithGoogle = async () => {
    if (!onGoogle) return
    setLocalError('')
    setSuccessMessage(null)
    setGoogleLoading(true)
    try {
      await onGoogle()
    } finally {
      // If the redirect happens the page unloads; otherwise re-enable the button.
      window.setTimeout(() => setGoogleLoading(false), 4000)
    }
  }

  const resetPassword = async () => {
    const resetEmail = email.trim()
    setLocalError('')
    setResetError('')

    if (!resetEmail) {
      setLocalError('Enter your email first, then request a reset link.')
      return
    }

    setResetLoading(true)
    try {
      localStorage.setItem(rememberedEmailKey, resetEmail)
      await onResetPassword(resetEmail)
      setCanResend(false)
      setResetSentEmail(resetEmail)
    } catch (error) {
      setResetError(error instanceof Error ? error.message : 'ShipCheck could not send a reset link. Try again.')
    } finally {
      setResetLoading(false)
    }
  }

  const returnToLogin = () => {
    setResetError('')
    setResetSentEmail('')
    setPassword('')
  }

  const errorMessage = localError || resetError || authError
  const busy = authLoading || googleLoading

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="brand onboarding-brand">
          <div className="brand-mark" aria-hidden="true">
            <Check size={20} strokeWidth={3} />
          </div>
          <div>
            <strong>ShipCheck</strong>
            <span>Launch accountability</span>
          </div>
        </div>

        <div>
          <h1>{mode === 'signup' ? 'Create your ShipCheck workspace' : 'Log in to ShipCheck'}</h1>
          <p className="muted">
            {mode === 'signup' ? 'Track scope, log progress and see your real launch date.' : 'Welcome back. Pick up where you left off.'}
          </p>
        </div>

        {resetSentEmail ? (
          <div className="reset-confirmation" role="status">
            <div className="reset-confirmation-mark" aria-hidden="true">
              <Check size={20} />
            </div>
            <div>
              <h2>Reset link sent.</h2>
              <p>
                Check your inbox for <strong>{resetSentEmail}</strong>. The link expires in 1 hour.
              </p>
            </div>

            <div className="resend-row">
              {canResend ? (
                <button className="button subtle" type="button" onClick={resetPassword} disabled={resetLoading}>
                  {resetLoading ? (
                    <>
                      <span className="button-spinner" aria-hidden="true" />
                      Sending reset link...
                    </>
                  ) : (
                    'Resend link'
                  )}
                </button>
              ) : (
                <span>Resend available in 30s</span>
              )}
              <button className="button secondary" type="button" onClick={returnToLogin}>
                Back to log in
              </button>
            </div>

            {resetError && (
              <div className="inline-error reset-error" role="alert">
                <AlertTriangle size={18} />
                <p>{resetError}</p>
              </div>
            )}
          </div>
        ) : (
          <>
            {successMessage && (
              <div className="auth-success" role="status">
                <CircleCheck size={20} aria-hidden="true" />
                <div>
                  <strong>{successMessage.title}</strong>
                  <p>{successMessage.body}</p>
                </div>
              </div>
            )}

            <div className="auth-toggle" role="tablist" aria-label="Authentication mode">
              <button className={mode === 'signup' ? 'active' : ''} type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>
                Sign up
              </button>
              <button className={mode === 'signin' ? 'active' : ''} type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>
                Log in
              </button>
            </div>

            {onGoogle && (
              <>
                <button className="auth-google" type="button" onClick={continueWithGoogle} disabled={busy}>
                  {googleLoading ? <span className="button-spinner" aria-hidden="true" /> : <GoogleMark />}
                  Continue with Google
                </button>
                <div className="auth-divider" role="separator">
                  <span>or {mode === 'signup' ? 'sign up' : 'log in'} with email</span>
                </div>
              </>
            )}

            <form className="auth-form" method="post" action="#" onSubmit={submit} noValidate>
              {mode === 'signup' && (
                <label htmlFor="auth-name">
                  Name
                  <input id="auth-name" name="name" value={name} autoComplete="name" onChange={(event) => setName(event.target.value)} />
                </label>
              )}
              <label htmlFor="auth-email">
                Email
                <input
                  id="auth-email"
                  name="email"
                  value={email}
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
              <label htmlFor="auth-password">
                Password
                <input
                  id="auth-password"
                  name="password"
                  value={password}
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>

              {errorMessage && (
                <div className="inline-error" role="alert">
                  <AlertTriangle size={18} />
                  <p>{errorMessage}</p>
                </div>
              )}

              {notice && !errorMessage && !successMessage && <p className="success-note">{notice}</p>}

              <button className="button primary full" type="submit" disabled={busy}>
                {authLoading ? 'Working...' : mode === 'signup' ? 'Create account' : 'Log in'}
                <ArrowRight size={16} />
              </button>
            </form>

            {mode === 'signin' && (
              <button className="button subtle full" type="button" onClick={resetPassword} disabled={resetLoading || busy}>
                {resetLoading ? (
                  <>
                    <span className="button-spinner" aria-hidden="true" />
                    Sending reset link...
                  </>
                ) : (
                  'Forgot password? Send a reset link'
                )}
              </button>
            )}
          </>
        )}
        <div className="auth-legal-links">
          <button type="button" onClick={() => onNavigate?.('/privacy')}>
            Privacy
          </button>
          <button type="button" onClick={() => onNavigate?.('/terms')}>
            Terms
          </button>
        </div>
      </section>
    </main>
  )
}
