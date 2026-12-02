'use client'

// Tells a screen whether this user pays with real money ("live") or with Razorpay test details ("test").
// The server decides: demo accounts are always "test", everyone else is "live" once real payments are on.
import useSWR from 'swr'
import { api } from './api'
import { useAuthStore } from '@/store/auth'

/** True when this user's payments are real. While loading, or if the check fails, it is false. */
export function useLivePayments(): boolean {
  const userId = useAuthStore((s) => s.user?.id)
  const { data } = useSWR(userId ? ['payment-mode', userId] : null, () =>
    api<{ mode: 'test' | 'live' }>('/payments/mode'),
  )
  return data?.mode === 'live'
}
