// Email and password sign up and sign in.
// In demo mode (no backend configured) only the demo account below can sign in.

import { api, isDemoMode, setAccessToken, setRefreshToken } from './api'
import { saveDemoSession } from './auth-api'
import { useAuthStore } from '@/store/auth'
import { mockUser } from './mocks'

// The demo login shown on the sign-in screen. It only works in demo mode.
export const DEMO_ACCOUNT = { email: 'demo@flatmate.app', password: 'FlatmateDemo2025!' }

// Signs in as the sample user without calling the backend.
// The session is saved locally so a page refresh keeps the user signed in.
function signInAsDemo() {
  const accessToken = 'demo-session'
  const user = { ...mockUser, plan: 'FREE' }
  setAccessToken(accessToken)
  useAuthStore.getState().setSession(user as never)
  saveDemoSession(user)
  return { accessToken, user, isNewUser: false }
}

// What the backend sends back after a successful sign up or sign in.
export type AuthResponse = {
  accessToken: string
  refreshToken?: string
  user: { id: string; name: string; role: string; plan: string }
  // Sent by Continue with Google: the first name from the Google account.
  firstName?: string
  isNewUser: boolean
}

/** "Good morning" / "Good afternoon" / "Good evening" for the person's local time. */
export function timeGreeting(date = new Date()): string {
  const h = date.getHours()
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** The first name to greet someone with: Google's given name when we have it, else the first word of the name. */
export function firstNameOf(result: Pick<AuthResponse, 'user' | 'firstName'>, fallback = 'friend'): string {
  return (result.firstName || result.user.name || '').trim().split(/\s+/)[0] || fallback
}

/**
 * Continue with Google: sends the ID token Google gave the browser to our API, which checks it with Google
 * and signs the user in (creating the account the first time).
 */
export async function signInWithGoogle(credential: string) {
  const result = await api<AuthResponse>('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  })
  setAccessToken(result.accessToken)
  setRefreshToken(result.refreshToken)
  useAuthStore.getState().setSession(result.user as never)
  return result
}

/**
 * Creates a new account. It does NOT sign in: the app shows "Signed up" and the person then logs in.
 */
export async function signUpWithEmail(email: string, password: string, name?: string) {
  if (isDemoMode()) {
    throw new Error('Demo mode does not create real accounts. Use the demo sign-in below to explore the app.')
  }
  return api<{ user: { id: string; name: string } }>('/auth/email/signup', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), password, ...(name ? { name } : {}) }),
  })
}

/**
 * Signs in with email and password.
 * In demo mode it only accepts the demo account and never calls the backend.
 */
export async function signInWithEmail(email: string, password: string) {
  if (isDemoMode()) {
    if (email.trim().toLowerCase() !== DEMO_ACCOUNT.email || password !== DEMO_ACCOUNT.password) {
      throw new Error('Account service is not configured. Sign in with the demo account shown below.')
    }
    return signInAsDemo()
  }
  const result = await api<AuthResponse>('/auth/email/signin', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  })
  setAccessToken(result.accessToken)
  setRefreshToken(result.refreshToken)
  useAuthStore.getState().setSession(result.user as never)
  return result
}

// Shorter names for the same functions, kept so older imports still work.
export const signUpEmail = signUpWithEmail
export const signInEmail = signInWithEmail

/** Asks for a reset link. The server answers the same whether or not the account exists. */
export async function requestPasswordReset(email: string) {
  await api('/auth/password/forgot', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase() }) })
}

/** Sets a new password from the emailed link. Every device is logged out after. */
export async function resetPassword(token: string, password: string) {
  await api('/auth/password/reset', { method: 'POST', body: JSON.stringify({ token, password }) })
}

/** Confirms the email from the emailed link. */
export async function verifyEmail(token: string) {
  await api('/auth/email/verify', { method: 'POST', body: JSON.stringify({ token }) })
}
