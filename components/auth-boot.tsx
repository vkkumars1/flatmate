'use client'
// Restores the login session once when the app first loads, and logs this tab out when another tab
// logs out. It renders nothing.

import { useEffect, useRef } from 'react'
import { hydrateSession, markActive, watchForLogoutInOtherTabs } from '@/lib/auth-api'
import { useAuthStore } from '@/store/auth'

/**
 * Calls hydrateSession() once, then marks the session as checked in the auth store,
 * whether the restore worked or not.
 */
export function AuthBoot() {
  const ran = useRef(false)
  // The ref guard stops a second run, for example in React Strict Mode where effects run twice.
  useEffect(() => {
    if (ran.current) return
    ran.current = true
    void hydrateSession().finally(() => useAuthStore.getState().markSessionHydrated())
  }, [])
  // Logging out in one tab logs out every tab.
  useEffect(() => watchForLogoutInOtherTabs(), [])
  // While signed in, remember that the app is in use: now, every minute, and when the tab is hidden or closed.
  const signedIn = useAuthStore((s) => !!s.user)
  useEffect(() => {
    if (!signedIn) return
    markActive()
    const id = window.setInterval(markActive, 60_000)
    window.addEventListener('pagehide', markActive)
    document.addEventListener('visibilitychange', markActive)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('pagehide', markActive)
      document.removeEventListener('visibilitychange', markActive)
    }
  }, [signedIn])
  return null
}
