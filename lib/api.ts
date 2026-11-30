// The fetch wrapper every backend call goes through.
// It adds the access token, refreshes it when it expires, and turns server errors into clear messages.

// Backend address without a trailing slash. Empty means no backend is set up (demo mode).
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '')
// The access token is kept only in memory, so it disappears when the tab closes.
let accessToken: string | null = null
// The refresh token also lives in an httpOnly cookie, but that cookie is cross-site (vercel.app to onrender.com).
// Safari and mobile Chrome block it, which logged users out on every page refresh.
// So we also keep the refresh token in localStorage and send it in the request body.
const REFRESH_KEY = 'ff.rt'
/** Saves the refresh token, or removes it when given nothing. */
export function setRefreshToken(token: string | null | undefined) {
  if (typeof window === 'undefined') return
  try {
    if (token) window.localStorage.setItem(REFRESH_KEY, token)
    else window.localStorage.removeItem(REFRESH_KEY)
  } catch {
    // Some browsers block storage, for example in private mode. We just skip saving.
    /* storage blocked */
  }
}
/** Reads the saved refresh token, or null if there is none or storage is blocked. */
export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(REFRESH_KEY)
  } catch {
    return null
  }
}
// The refresh call that is running right now, if any. Sharing it means many failed requests only cause one refresh.
// The listeners are told whenever the access token changes, for example by the socket client.
let refreshPromise: Promise<boolean> | null = null
const accessTokenListeners = new Set<(token: string | null) => void>()

/** Stores a new access token and tells every listener about it. */
export function setAccessToken(token: string | null) {
  if (accessToken === token) return
  accessToken = token
  for (const listener of accessTokenListeners) listener(token)
}
/** Runs the listener each time the access token changes. Returns a function that stops listening. */
export function subscribeToAccessToken(listener: (token: string | null) => void) {
  accessTokenListeners.add(listener)
  return () => accessTokenListeners.delete(listener)
}
/**
 * An error that carries the HTTP status and the backend error code, for example 402 SWIPE_LIMIT.
 * The UI uses these to react to each case, like showing the paywall when swipes run out.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
    public details?: { resetsAt?: string } & Record<string, unknown>,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** The current access token, or null when signed out. */
export function getAccessToken() {
  return accessToken
}
/** The backend address, or an empty string when none is set. */
export function getApiUrl() {
  return API_URL
}
/** True when the app should use sample data instead of the real backend. */
export function isDemoMode() {
  return process.env.NEXT_PUBLIC_USE_MOCKS === 'true' || !API_URL
}

// What /auth/refresh returns. The last good result is kept so refreshSession() can hand it back.
type RefreshResult = {
  accessToken: string
  refreshToken?: string
  user?: { id: string; name: string; role: string; plan: string }
}
let lastRefresh: RefreshResult | null = null

/**
 * Gets a fresh access token and returns the refresh result.
 * Returns null when the session is really gone.
 */
export async function refreshSession(): Promise<RefreshResult | null> {
  return (await refresh()) ? lastRefresh : null
}

// Calls /auth/refresh with the saved refresh token and stores the new tokens.
// If a refresh is already running, it returns that same promise instead of starting another one.
// Returns true on success and false otherwise.
async function refresh() {
  if (refreshPromise) return refreshPromise

  const pending = (async () => {
    try {
      const stored = getRefreshToken()
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stored ? { refreshToken: stored } : {}),
      })
      // Only a clear 401 means the user is logged out.
      // Network blips and slow server starts keep the stored token so we can try again later.
      if (response.status === 401) {
        setRefreshToken(null)
        return false
      }
      if (!response.ok) return false
      const data = (await response.json()) as RefreshResult
      if (!data.accessToken) return false
      lastRefresh = data
      setRefreshToken(data.refreshToken)
      setAccessToken(data.accessToken)
      return true
    } catch {
      return false
    }
  })()

  // Remember the running refresh, and forget it once it is done.
  refreshPromise = pending
  try {
    return await pending
  } finally {
    if (refreshPromise === pending) refreshPromise = null
  }
}

/**
 * Calls the backend and returns the parsed JSON.
 * Requests time out after 10 seconds.
 * On a 401 it refreshes the token once and retries the request.
 * Failed responses become an ApiError with a short, friendly message.
 */
export async function api<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  if (!API_URL) throw new Error('The account service is not configured for this build.')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...init.headers,
      },
    })
    // The access token may have expired. Refresh it and try once more.
    if (response.status === 401 && !retried && (await refresh())) return api<T>(path, init, true)
    if (!response.ok) {
      const contentType = response.headers.get('content-type') ?? ''
      let message = ''
      let code = ''
      let details: Record<string, unknown> | undefined
      // Pull a message, error code and details out of the error body.
      // The backend may send the error as a plain string or as an object.
      if (contentType.includes('application/json')) {
        const body = (await response.json().catch(() => null)) as {
          message?: string
          error?: string | { message?: string; code?: string }
        } | null
        message = body?.message ?? (typeof body?.error === 'string' ? body.error : body?.error?.message) ?? ''
        code = typeof body?.error === 'object' ? (body.error?.code ?? '') : ''
        details =
          typeof body?.error === 'object'
            ? (body.error as { details?: Record<string, unknown> }).details
            : undefined
      } else {
        // Use a plain text error as the message, but never show an HTML error page to the user.
        const text = await response.text().catch(() => '')
        if (text.trim() && !/^\s*<!doctype html|^\s*<html/i.test(text)) message = text.trim().slice(0, 240)
      }
      // Hide server details on 5xx errors and give a simple hint on rate limits.
      const msg =
        response.status >= 500
          ? 'Something went wrong on our end.'
          : response.status === 429
            ? 'Slow down a bit.'
            : message || `Request failed (${response.status})`
      throw new ApiError(msg, response.status, code, details)
    }
    // Some endpoints return no body. In that case we return undefined.
    const ct = response.headers.get('content-type') ?? ''
    if (ct.includes('application/json')) return response.json()
    return undefined as unknown as T
  } catch (error) {
    // Turn timeouts and network failures into messages a user can understand.
    if (error instanceof DOMException && error.name === 'AbortError')
      throw new Error('The account service is taking too long to respond. Try again in a moment.')
    if (error instanceof TypeError && error.message === 'Failed to fetch')
      throw new Error('Unable to reach the account service. Please try again.')
    throw error
  } finally {
    clearTimeout(timeout)
  }
}
