import { api, getApiUrl, getAccessToken, getRefreshToken, isDemoMode, refreshSession, setAccessToken, setRefreshToken } from './api'
import { disconnectSocket } from './socket'
import { useAuthStore } from '@/store/auth'

type AuthUser = { id: string; name: string; role: string; plan: string; email?: string; phone?: string }
const DEMO_SESSION_KEY = 'flatfit:demo-session:v1'

export function saveDemoSession(user: AuthUser) {
  if (typeof window !== 'undefined') window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user))
}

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

function persist(user: AuthUser, accessToken: string) {
  setAccessToken(accessToken)
  useAuthStore.getState().setSession(user as never)
}

export async function logout() {
  try { await api('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: getRefreshToken() }) }) } catch { /* ignore */ }
  setRefreshToken(null)
  if (typeof window !== 'undefined') window.localStorage.removeItem(DEMO_SESSION_KEY)
  setAccessToken(null)
  disconnectSocket()
  useAuthStore.getState().clearSession()
}

export async function tryRefresh() {
  if (!getApiUrl()) return null
  return refreshSession()
}

export async function hydrateSession() {
  if (isDemoMode()) {
    const user = restoreDemoSession()
    if (!user) return null
    setAccessToken('demo-session')
    useAuthStore.getState().setSession(user as never)
    return user
  }

  // why: Render's free tier can take ~50s to wake. A timeout is not a logout, so keep retrying while we still
  // hold a refresh token; only a real 401 (token cleared in refresh()) ends the session.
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
