'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Lock, Mail, UserRound } from 'lucide-react'
import { useAuthStore } from '@/store/auth'
import { DEMO_ACCOUNT, signInEmail, signUpEmail } from '@/lib/email-auth'
import { isDemoMode } from '@/lib/api'
import { playLoginSound } from '@/lib/sounds'

const PUBLIC_PREFIXES = ['/', '/waking-up']

type Mode = 'signin' | 'signup'

function isPublic(pathname: string) {
  return pathname === '/' || PUBLIC_PREFIXES.some((prefix) => prefix !== '/' && pathname.startsWith(prefix))
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const sessionHydrated = useAuthStore((state) => state.sessionHydrated)
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (isPublic(pathname) || user) return <>{children}</>
  if (!sessionHydrated) return <div className="grid min-h-[60vh] place-items-center bg-[#f4efe6] px-6 text-center font-mono text-xs uppercase tracking-[0.16em] text-[#111]/60" role="status">Restoring your session…</div>

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!email.includes('@') || password.length < 6 || (mode === 'signup' && name.trim().length < 2)) {
      setError(mode === 'signup' ? 'Add your name, a valid email, and a password with at least 6 characters.' : 'Enter a valid email and a password with at least 6 characters.')
      return
    }
    try {
      setBusy(true)
      if (mode === 'signup') await signUpEmail(email, password, name.trim())
      else await signInEmail(email, password)
      playLoginSound()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authentication failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDemoSignIn() {
    setError(null)
    try {
      setBusy(true)
      await signInEmail(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password)
      playLoginSound()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Demo sign-in failed')
    } finally {
      setBusy(false)
    }
  }

  const demoMode = isDemoMode()
  const tabClass = (active: boolean) => `flex-1 border-b-2 px-3 py-3 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors ${active ? 'border-[#ff4d2e] text-[#ff4d2e]' : 'border-transparent text-[#111]/50 hover:text-[#111]'}`

  return (
    <div className="relative">
      <div className="pointer-events-none select-none blur-md" aria-hidden="true">{children}</div>
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#111]/55 px-4 py-8 backdrop-blur-sm sm:px-6">
        <section aria-labelledby="auth-title" className="w-full max-w-md rounded-[1.75rem] border-2 border-[#111] bg-[#f4efe6] p-6 shadow-[8px_8px_0_#111] md:p-8">
          <p className="text-center font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e]">A better kind of home starts here</p>
          <h1 id="auth-title" className="mt-3 text-center font-display text-3xl font-extrabold tracking-[-.04em]">{mode === 'signup' ? 'Meet your next flatmate.' : 'Welcome back.'}</h1>
          <p className="mt-2 text-center text-sm text-[#111]/60">{mode === 'signup' ? 'Create your account and tell us how you live.' : 'Sign in to pick up where you left off.'}</p>

          <div className="mt-6 flex border-b-2 border-[#111]/15" role="tablist" aria-label="Account access">
            <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => { setMode('signin'); setError(null) }} className={tabClass(mode === 'signin')}>Log in</button>
            <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => { setMode('signup'); setError(null) }} className={tabClass(mode === 'signup')}>Sign up</button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
            {mode === 'signup' && <label className="flex items-center gap-2 rounded-xl border-2 border-[#111] bg-white px-3 py-3"><UserRound aria-hidden="true" size={17} /><span className="sr-only">Your name</span><input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" className="min-w-0 flex-1 bg-transparent text-sm outline-none" minLength={2} required /></label>}
            <label className="flex items-center gap-2 rounded-xl border-2 border-[#111] bg-white px-3 py-3"><Mail aria-hidden="true" size={17} /><span className="sr-only">Email address</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" className="min-w-0 flex-1 bg-transparent text-sm outline-none" required /></label>
            <label className="flex items-center gap-2 rounded-xl border-2 border-[#111] bg-white px-3 py-3"><Lock aria-hidden="true" size={17} /><span className="sr-only">Password</span><input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password (6+ characters)" className="min-w-0 flex-1 bg-transparent text-sm outline-none" minLength={6} required /></label>
            <button type="submit" disabled={busy} className="mt-1 w-full rounded-xl border-2 border-[#111] bg-[#ff4d2e] px-6 py-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white shadow-[4px_4px_0_#111] transition hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none disabled:opacity-60">{busy ? 'One moment…' : mode === 'signup' ? 'Create account' : 'Log in'}</button>
          </form>

          {demoMode && <section className="mt-5 rounded-xl border-2 border-dashed border-[#111]/30 bg-white/70 p-4" aria-label="Demo account"><p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#111]/60">Demo access · account service unavailable</p><p className="mt-2 font-mono text-xs">{DEMO_ACCOUNT.email}</p><p className="mt-1 font-mono text-xs">{DEMO_ACCOUNT.password}</p><button type="button" onClick={handleDemoSignIn} disabled={busy} className="mt-3 w-full rounded-lg border-2 border-[#111] bg-[#c8ff3d] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider shadow-[3px_3px_0_#111] transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none disabled:opacity-60">Explore with demo</button><p className="mt-2 text-center font-mono text-[10px] leading-relaxed text-[#111]/60">Demo activity is separate from your real account.</p></section>}
          {error && <p role="alert" className="mt-4 rounded-lg bg-[#ff4d2e]/10 px-3 py-2 text-center text-sm text-[#a32f1d]">{error}</p>}
          <button type="button" onClick={() => router.push('/')} className="mt-5 block w-full text-center font-mono text-[10px] uppercase tracking-wider text-[#111]/60 hover:text-[#111]">Back to home</button>
        </section>
      </div>
    </div>
  )
}
