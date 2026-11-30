const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '')
let accessToken: string | null = null
// why: the httpOnly refresh cookie is cross-site (vercel.app -> onrender.com) and Safari / mobile Chrome
// block it, which logged users out on every refresh. We also keep the refresh token here and send it in the body.
const REFRESH_KEY = 'ff.rt'
export function setRefreshToken(token: string | null | undefined) {
  if (typeof window === 'undefined') return
  try { if (token) window.localStorage.setItem(REFRESH_KEY, token); else window.localStorage.removeItem(REFRESH_KEY) } catch { /* storage blocked */ }
}
export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  try { return window.localStorage.getItem(REFRESH_KEY) } catch { return null }
}
let refreshPromise: Promise<boolean> | null = null
const accessTokenListeners = new Set<(token: string | null) => void>()

export function setAccessToken(token: string | null) {
  if (accessToken === token) return
  accessToken = token
  for (const listener of accessTokenListeners) listener(token)
}
export function subscribeToAccessToken(listener: (token: string | null) => void) {
  accessTokenListeners.add(listener)
  return () => accessTokenListeners.delete(listener)
}
/** Error with the HTTP status and backend error code (e.g. 402 SWIPE_LIMIT) so UI can react precisely. */
export class ApiError extends Error {
  constructor(message: string, public status: number, public code: string, public details?: { resetsAt?: string } & Record<string, unknown>) { super(message); this.name = 'ApiError' }
}

export function getAccessToken() { return accessToken }
export function getApiUrl() { return API_URL }
export function isDemoMode() { return process.env.NEXT_PUBLIC_USE_MOCKS === 'true' || !API_URL }

type RefreshResult = { accessToken: string; refreshToken?: string; user?: { id: string; name: string; role: string; plan: string } }
let lastRefresh: RefreshResult | null = null

/** One in-flight refresh per tab; rotates and stores both tokens. Returns null when the session is really gone. */
export async function refreshSession(): Promise<RefreshResult | null> {
  return (await refresh()) ? lastRefresh : null
}

async function refresh() {
  if (refreshPromise) return refreshPromise

  const pending = (async () => {
    try {
      const stored = getRefreshToken()
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stored ? { refreshToken: stored } : {}),
      })
      // why: only a definite 401 means "logged out"; network blips / cold starts keep the stored token for next time.
      if (response.status === 401) { setRefreshToken(null); return false }
      if (!response.ok) return false
      const data = await response.json() as RefreshResult
      if (!data.accessToken) return false
      lastRefresh = data
      setRefreshToken(data.refreshToken)
      setAccessToken(data.accessToken)
      return true
    } catch {
      return false
    }
  })()

  refreshPromise = pending
  try {
    return await pending
  } finally {
    if (refreshPromise === pending) refreshPromise = null
  }
}

export async function api<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  if (!API_URL) throw new Error('The account service is not configured for this build.')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: 'include',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), ...init.headers },
    })
    if (response.status === 401 && !retried && await refresh()) return api<T>(path, init, true)
    if (!response.ok) {
      const contentType = response.headers.get('content-type') ?? ''
      let message = ''
      let code = ''
      let details: Record<string, unknown> | undefined
      if (contentType.includes('application/json')) {
        const body = await response.json().catch(() => null) as { message?: string; error?: string | { message?: string; code?: string } } | null
        message = body?.message ?? (typeof body?.error === 'string' ? body.error : body?.error?.message) ?? ''
        code = typeof body?.error === 'object' ? body.error?.code ?? '' : ''
        details = typeof body?.error === 'object' ? (body.error as { details?: Record<string, unknown> }).details : undefined
      } else {
        const text = await response.text().catch(() => '')
        if (text.trim() && !/^\s*<!doctype html|^\s*<html/i.test(text)) message = text.trim().slice(0, 240)
      }
      const msg = response.status >= 500 ? 'Something went wrong on our end.' : response.status === 429 ? 'Slow down a bit.' : message || `Request failed (${response.status})`
      throw new ApiError(msg, response.status, code, details)
    }
    const ct = response.headers.get('content-type') ?? ''
    if (ct.includes('application/json')) return response.json()
    return undefined as unknown as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('The account service is taking too long to respond. Try again in a moment.')
    if (error instanceof TypeError && error.message === 'Failed to fetch') throw new Error('Unable to reach the account service. Please try again.')
    throw error
  } finally { clearTimeout(timeout) }
}
