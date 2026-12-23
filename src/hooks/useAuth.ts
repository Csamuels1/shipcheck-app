import { useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase, type AuthSession, type AuthUser } from '../lib/supabase'

const passwordRecoveryKey = 'shipcheck.auth.password-recovery'

function hasRecoveryInUrl() {
  const search = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  return search.get('type') === 'recovery' || hash.get('type') === 'recovery'
}

function readPasswordRecoveryFlag() {
  return sessionStorage.getItem(passwordRecoveryKey) === 'true' || hasRecoveryInUrl()
}

function persistPasswordRecoveryFlag() {
  sessionStorage.setItem(passwordRecoveryKey, 'true')
}

function clearPasswordRecoveryFlag() {
  sessionStorage.removeItem(passwordRecoveryKey)
}

function readAuthErrorFromUrl() {
  const search = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const message = search.get('error_description') || hash.get('error_description')
  return message ? message.replace(/\+/g, ' ') : ''
}

function appBaseUrl() {
  return (import.meta.env.VITE_APP_URL as string | undefined)?.replace(/\/$/, '') || window.location.origin
}

/**
 * signed-in: a session started right away (email confirmation is off).
 * confirm-email: the account exists but the user must confirm their email before logging in.
 * exists: the email is already registered.
 */
export type SignUpResult = 'signed-in' | 'confirm-email' | 'exists' | 'error'

type AuthState = {
  authError: string
  authLoading: boolean
  clearPasswordRecovery: () => void
  configured: boolean
  initializing: boolean
  isPasswordRecovery: boolean
  resetPassword: (email: string) => Promise<void>
  session: AuthSession | null
  signIn: (email: string, password: string) => Promise<boolean>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<SignUpResult>
  updatePassword: (password: string) => Promise<void>
  user: AuthUser | null
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<AuthSession | null>(null)
  // initializing: restoring the saved session on first load (the app shows a skeleton).
  // authLoading: a sign-in/sign-up request is in flight (the auth form stays mounted).
  const [initializing, setInitializing] = useState(isSupabaseConfigured)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState(readAuthErrorFromUrl)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(readPasswordRecoveryFlag)

  useEffect(() => {
    if (!supabase) return

    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) setAuthError(error.message)
      setSession(data.session)
      if (readPasswordRecoveryFlag()) {
        persistPasswordRecoveryFlag()
        setIsPasswordRecovery(true)
      }
      setInitializing(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const recoveryEvent = event === 'PASSWORD_RECOVERY' || readPasswordRecoveryFlag()
      if (recoveryEvent) persistPasswordRecoveryFlag()
      setSession(nextSession)
      setIsPasswordRecovery(recoveryEvent)
      setInitializing(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signUp = async (name: string, email: string, password: string): Promise<SignUpResult> => {
    if (!supabase) return 'error'
    setAuthError('')
    setAuthLoading(true)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name }, emailRedirectTo: `${appBaseUrl()}/login` },
    })
    setAuthLoading(false)

    if (error) {
      if (/already registered|already exists/i.test(error.message)) return 'exists'
      setAuthError(error.message)
      return 'error'
    }
    if (data.session) return 'signed-in'
    // With email confirmation on, Supabase hides existing accounts by returning a user with no identities.
    if (data.user && data.user.identities?.length === 0) return 'exists'
    return 'confirm-email'
  }

  const signIn = async (email: string, password: string) => {
    if (!supabase) return false
    setAuthError('')
    clearPasswordRecoveryFlag()
    setIsPasswordRecovery(false)
    setAuthLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setAuthError(
        /email not confirmed/i.test(error.message)
          ? 'Confirm your email first. Open the link we sent to your inbox, then log in.'
          : error.message,
      )
    }
    setAuthLoading(false)
    return !error
  }

  const signInWithGoogle = async () => {
    if (!supabase) return
    setAuthError('')
    clearPasswordRecoveryFlag()
    setIsPasswordRecovery(false)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${appBaseUrl()}/login`,
        queryParams: { prompt: 'select_account' },
      },
    })
    // On success the browser leaves for Google, so only errors come back here.
    if (error) setAuthError(error.message)
  }

  const resetPassword = async (email: string) => {
    if (!supabase) return
    setAuthError('')
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${appBaseUrl()}/reset-password`,
    })
    if (error) {
      setAuthError(error.message)
      throw error
    }
  }

  const signOut = async () => {
    if (!supabase) return
    setAuthError('')
    clearPasswordRecoveryFlag()
    setIsPasswordRecovery(false)
    await supabase.auth.signOut()
  }

  const updatePassword = async (password: string) => {
    if (!supabase) return
    setAuthError('')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setAuthError(error.message)
      throw error
    }
  }

  const clearPasswordRecovery = () => {
    clearPasswordRecoveryFlag()
    setIsPasswordRecovery(false)
  }

  return {
    authError,
    authLoading,
    clearPasswordRecovery,
    configured: isSupabaseConfigured,
    initializing,
    isPasswordRecovery,
    resetPassword,
    session,
    signIn,
    signInWithGoogle,
    signOut,
    signUp,
    updatePassword,
    user: session?.user ?? null,
  }
}
