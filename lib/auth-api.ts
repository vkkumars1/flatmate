import { api, getApiUrl, getAccessToken, isDemoMode, setAccessToken } from './api'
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
  try { await api('/auth/logout', { method: 'POST' }) } catch { /* ignore */ }
  if (typeof window !== 'undefined') window.localStorage.removeItem(DEMO_SESSION_KEY)
  setAccessToken(null)
  disconnectSocket()
  useAuthStore.getState().clearSession()
}

export async function tryRefresh() {
  try {
    const apiUrl = getApiUrl()
    if (!apiUrl) return null
    const response = await fetch(`${apiUrl}/auth/refresh`, { method: 'POST', credentials: 'include' })
    if (!response.ok) return null
    const data = await response.json() as { accessToken: string; user?: AuthUser }
    if (!data.accessToken) return null
    setAccessToken(data.accessToken)
    return data
  } catch { return null }
}

export async function hydrateSession() {
  if (isDemoMode()) {
    const user = restoreDemoSession()
    if (!user) return null
    setAccessToken('demo-session')
    useAuthStore.getState().setSession(user as never)
    return user
  }

  const currentToken = getAccessToken()
  if (!currentToken) {
    const refreshed = await tryRefresh()
    if (!refreshed) return null
  }
  try {
    const me = await api<{ user: AuthUser }>('/me', { method: 'GET' })
    persist(me.user, getAccessToken() ?? currentToken ?? '')
    return me.user
  } catch {
    useAuthStore.getState().clearSession()
    setAccessToken(null)
    return null
  }
}
