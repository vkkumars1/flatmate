'use client'

// On the home page: someone who already has an account and a finished profile goes straight to /discover,
// with a short "Welcome back" screen while their session is restored. New visitors just see the landing page.

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import { getRefreshToken } from '@/lib/api'
import { getProfile } from '@/lib/mock-api'
import { RestoringSession } from '@/components/auth-gate'

/** Wraps the landing page. Shows the page to visitors, and moves signed-in users with a profile to /discover. */
export function ReturningUser({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const hydrated = useAuthStore((s) => s.sessionHydrated)
  // Read the saved token only in the browser, after the first render, so server and client HTML match.
  const [returning, setReturning] = useState(false)
  useEffect(() => setReturning(!!getRefreshToken()), [])

  useEffect(() => {
    if (!returning || !hydrated) return
    if (!user) return setReturning(false)
    let alive = true
    getProfile()
      .then((p) => {
        if (!alive) return
        if (p?.lifestyle?.cleanliness) router.replace('/discover')
        else setReturning(false)
      })
      .catch(() => alive && setReturning(false))
    return () => {
      alive = false
    }
  }, [returning, hydrated, user, router])

  return (
    <>
      {children}
      {returning && <RestoringSession />}
    </>
  )
}
