import { api, getApiUrl, getAccessToken, setAccessToken } from './api'
import { disconnectSocket } from './socket'
import { useAuthStore } from '@/store/auth'

type AuthUser = { id: string; name: string; role: string; plan: string; email?: string; phone?: string }
function persist(user: AuthUser, accessToken: string) {
  setAccessToken(accessToken)
  useAuthStore.getState().setSession(user as never)
}

export async function logout() {
  try { await api('/auth/logout', { method: 'POST' }) } catch { /* ignore */ }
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
