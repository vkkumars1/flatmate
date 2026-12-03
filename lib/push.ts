// Phone notifications: registers the service worker, and turns notifications on or off for this device.
import { api } from './api'

/** True when this browser can get push notifications (on iPhone, only once FlatFit is on the home screen). */
export const canPush = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** Registers /sw.js once. Needed for "Install app" and for notifications. */
export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('/sw.js').catch(() => undefined)
}

function keyBytes(base64: string) {
  const s = atob((base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

/** The server's public key, or null when notifications are not set up on the server. */
export async function pushKey() {
  return (await api<{ key: string | null }>('/push/key')).key
}

/** Asks permission, subscribes this device and saves it on the server. Returns true when on. */
export async function enablePush(): Promise<boolean> {
  if (!canPush()) return false
  const key = await pushKey()
  if (!key) return false
  if ((await Notification.requestPermission()) !== 'granted') return false
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }))
  await api('/push/subscribe', { method: 'POST', body: JSON.stringify(sub.toJSON()) })
  return true
}

/** Logout: unsubscribes this device, so the next person on it never sees the old account's notifications. */
export async function disablePushLocally() {
  try {
    if (!canPush()) return
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    await sub?.unsubscribe()
  } catch {
    // Nothing to undo.
  }
}
