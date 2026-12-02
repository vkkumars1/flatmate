'use client'

// The pages the emailed links open: /account/reset (choose a new password) and /account/verify (confirm email).
// The token comes from the link. These pages work without a login, because the person may be logged out.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { resetPassword, verifyEmail } from '@/lib/email-auth'
import { Spinner } from '@/components/ui/foundation'

type State = 'form' | 'busy' | 'done' | 'error'

export function AccountLinkPage({ kind }: { kind: 'reset' | 'verify' }) {
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [state, setState] = useState<State>(kind === 'verify' ? 'busy' : 'form')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token') ?? ''
    setToken(t)
    if (!t) {
      setState('error')
      setMessage('This link is missing its code. Open the link from your email again.')
    } else if (kind === 'verify') {
      verifyEmail(t)
        .then(() => setState('done'))
        .catch((e) => {
          setState('error')
          setMessage(e instanceof Error ? e.message : 'Could not confirm your email.')
        })
    }
  }, [kind])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (password.length < 6) return setMessage('Use at least 6 characters.')
    setState('busy')
    setMessage('')
    try {
      await resetPassword(token, password)
      setState('done')
    } catch (e) {
      setState('error')
      setMessage(e instanceof Error ? e.message : 'Could not reset your password.')
    }
  }

  const title = kind === 'reset' ? 'New password.' : 'Confirm email.'
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-[#f4efe6] px-5 py-12 text-[#111]">
      <motion.section
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 18 }}
        className="w-full max-w-md rounded-3xl border-2 border-[#111] bg-white p-6 shadow-[8px_8px_0_#111]"
      >
        <p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#111]/55">flatfit / account</p>
        <h1 className="mt-2 font-display text-5xl leading-none">{title}</h1>

        {state === 'busy' && (
          <p role="status" className="mt-6 flex items-center gap-2 text-sm text-[#111]/70">
            <Spinner /> One moment…
          </p>
        )}

        {kind === 'reset' && state === 'form' && (
          <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
            <label className="flex items-center gap-2 rounded-xl border-2 border-[#111] bg-white px-3 py-3">
              <Lock aria-hidden="true" size={17} />
              <span className="sr-only">New password</span>
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="New password (6+ characters)"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                minLength={6}
                required
                autoFocus
              />
            </label>
            {message && <p role="alert" className="text-sm text-[#a32f1d]">{message}</p>}
            <button
              type="submit"
              className="w-full rounded-xl border-2 border-[#111] bg-[#ff4d2e] px-6 py-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white shadow-[4px_4px_0_#111] transition hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
            >
              Save new password
            </button>
          </form>
        )}

        {state === 'done' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-6">
            <p role="status" className="rounded-lg bg-[#c8ff3d]/50 px-3 py-2 text-sm">
              {kind === 'reset'
                ? 'Password changed. Every device was logged out, so log in with the new password.'
                : 'Your email is confirmed. Thanks!'}
            </p>
            <Link
              href="/discover"
              className="mt-4 block w-full rounded-xl border-2 border-[#111] bg-[#111] px-6 py-3.5 text-center font-mono text-[11px] font-bold uppercase tracking-wider text-white"
            >
              {kind === 'reset' ? 'Go to log in' : 'Open FlatFit'}
            </Link>
          </motion.div>
        )}

        {state === 'error' && (
          <div className="mt-6">
            <p role="alert" className="rounded-lg bg-[#ff4d2e]/10 px-3 py-2 text-sm text-[#a32f1d]">
              {message}
            </p>
            <Link href="/discover" className="mt-4 block text-center font-mono text-[10px] font-bold uppercase tracking-wider text-[#111]/60 hover:text-[#111]">
              Back to FlatFit
            </Link>
          </div>
        )}
      </motion.section>
    </main>
  )
}
