// Session helpers: restore the session on page load, refresh tokens, and log out.
// It also keeps a simple saved session for demo mode, when there is no backend.

import { disablePushLocally } from './push'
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
  // Step 1: end the session on the server. We send the refresh token in the body, and api() adds the
  // access token, so the server can end the session even if one of them is missing.
  try {
    await api('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: getRefreshToken() }) })
  } catch {
    // The server call can fail (for example when offline). We still wipe everything locally.
  }
  // Step 2: wipe everything this browser holds, then reload so nothing stays in memory.
  await wipeBrowserSession()
  if (typeof window !== 'undefined') window.location.replace('/')
}

/**
 * Removes every trace of the session from this browser: tokens in memory, the live socket,
 * localStorage (including onboarding drafts with personal details), sessionStorage, every cookie
 * JavaScript can reach, and the Cache Storage. The server deletes its own httpOnly cookie on logout.
 * Other open tabs notice the storage being cleared and log out too (see watchForLogoutInOtherTabs).
 */
export async function wipeBrowserSession() {
  await disablePushLocally()
  setAccessToken(null)
  disconnectSocket()
  useAuthStore.getState().clearSession()
  if (typeof window === 'undefined') return
  try {
    window.localStorage.clear()
    window.sessionStorage.clear()
  } catch {
    // Storage can be blocked (for example in some private modes). Nothing to clear then.
  }
  clearReadableCookies()
  try {
    if ('caches' in window) for (const key of await caches.keys()) await caches.delete(key)
  } catch {
    // Cache Storage is optional. Ignore if the browser does not allow it.
  }
}

/** Expires every cookie JavaScript can see, on this path and on the site root. */
function clearReadableCookies() {
  if (typeof document === 'undefined') return
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim()
    if (!name) continue
    for (const path of ['/', window.location.pathname]) {
      document.cookie = `${name}=; Max-Age=0; path=${path}`
      document.cookie = `${name}=; Max-Age=0; path=${path}; domain=${window.location.hostname}`
    }
  }
}

/**
 * Logs this tab out when another tab logs out. Clearing localStorage there fires a "storage" event here
 * (key null), and an ended session removes the saved refresh token (key "ff.rt", new value null).
 * Returns a function that stops watching.
 */
export function watchForLogoutInOtherTabs() {
  if (typeof window === 'undefined') return () => {}
  const onStorage = (event: StorageEvent) => {
    const cleared = event.key === null
    const tokenRemoved = event.key === 'ff.rt' && event.newValue === null
    if (!cleared && !tokenRemoved) return
    if (!useAuthStore.getState().user) return
    void wipeBrowserSession().then(() => window.location.replace('/'))
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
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

  // Nothing saved means a brand new visitor (or someone who logged out): no need to ask the server.
  if (!getRefreshToken()) {
    useAuthStore.getState().clearSession()
    // Google's sign in script can write its "g_state" cookie again while the page is closing during logout,
    // after our wipe. Clearing once more on the next load makes sure a logged out browser starts clean.
    clearReadableCookies()
    return null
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

// When this browser was last used while signed in. A refresh soon after is quiet; coming back after a long
// break shows "Restoring your session…". Logout wipes localStorage, so this goes too.
const ACTIVE_KEY = 'ff.lastActive'
const AWAY_MS = 30 * 60_000

/** Notes that the signed-in user is using the app right now. */
export function markActive() {
  try {
    localStorage.setItem(ACTIVE_KEY, String(Date.now()))
  } catch {
    // Storage blocked: we just show the restore text a little more often.
  }
}

/** True when the user has been away for more than 30 minutes (or we have no record). */
export function wasAwayLong() {
  try {
    const at = Number(localStorage.getItem(ACTIVE_KEY))
    return !at || Date.now() - at > AWAY_MS
  } catch {
    return true
  }
}
