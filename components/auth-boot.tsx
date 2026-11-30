'use client'
// Restores the login session once when the app first loads. It renders nothing.

import { useEffect, useRef } from 'react'
import { hydrateSession } from '@/lib/auth-api'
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
  return null
}
