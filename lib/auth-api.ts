// Session helpers: restore the session on page load, refresh tokens, and log out.
// It also keeps a simple saved session for demo mode, when there is no backend.

import {
  api,
  getApiUrl,
  getAccessToken,
  getRefreshToken,
  isDemoMode,
  refreshSession,
  setAccessToken,
  setRefreshToken,
} from './api'
import { disconnectSocket } from './socket'
import { useAuthStore } from '@/store/auth'

// The user fields the app needs after sign in.
type AuthUser = { id: string; name: string; role: string; plan: string; email?: string; phone?: string }
// localStorage key for the demo session. The version suffix lets us change the shape later.
const DEMO_SESSION_KEY = 'flatfit:demo-session:v1'

/** Saves the demo user in localStorage so a refresh keeps them signed in. */
export function saveDemoSession(user: AuthUser) {
  if (typeof window !== 'undefined') window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user))
}

// Reads the saved demo user back.
// If the saved value is broken or looks wrong, we remove it and return null.
function restoreDemoSession(): AuthUser | null {
  if (typeof window === 'undefined') return null
  try {
    const user = JSON.parse(window.localStorage.getItem(DEMO_SESSION_KEY) ?? 'null') as AuthUser | null
    return user && typeof user.id === 'string' && typeof user.name === 'string' ? user : null
  } catch {
    window.localStorage.removeItem(DEMO_SESSION_KEY)
    return null
  }
}

// Stores the access token and puts the user into the auth store.
function persist(user: AuthUser, accessToken: string) {
  setAccessToken(accessToken)
  useAuthStore.getState().setSession(user as never)
}

/**
 * Logs the user out everywhere in the app.
 * It tells the server to revoke the refresh token, then clears tokens, the socket and the auth store.
 */
export async function logout() {
  try {
    await api('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: getRefreshToken() }) })
  } catch {
    // The server call can fail (for example when offline). We still clear everything locally.
    /* ignore */
  }
  setRefreshToken(null)
  if (typeof window !== 'undefined') window.localStorage.removeItem(DEMO_SESSION_KEY)
  setAccessToken(null)
  disconnectSocket()
  useAuthStore.getState().clearSession()
}

/** Tries to get a new access token. Returns null when there is no backend configured. */
export async function tryRefresh() {
  if (!getApiUrl()) return null
  return refreshSession()
}

/**
 * Restores the session when the app loads.
 * Returns the signed-in user, or null if there is no valid session.
 */
export async function hydrateSession() {
  if (isDemoMode()) {
    const user = restoreDemoSession()
    if (!user) return null
    setAccessToken('demo-session')
    useAuthStore.getState().setSession(user as never)
    return user
  }

  // The server runs on Render's free tier, which can take about 50 seconds to wake up.
  // A timeout does not mean the user is logged out, so we keep retrying while we still have a refresh token.
  // Only a real 401 ends the session, because that is when refresh() clears the token.
  for (let attempt = 0; attempt < 8; attempt++) {
    if (!getAccessToken() && !(await tryRefresh())) {
      if (!getRefreshToken()) break
      await new Promise((resolve) => setTimeout(resolve, 4000))
      continue
    }
    try {
      const me = await api<{ user: AuthUser }>('/me', { method: 'GET' })
      persist(me.user, getAccessToken() ?? '')
      return me.user
    } catch {
      if (!getRefreshToken()) break
      await new Promise((resolve) => setTimeout(resolve, 4000))
    }
  }
  useAuthStore.getState().clearSession()
  setAccessToken(null)
  return null
}
