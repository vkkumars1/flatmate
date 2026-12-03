'use client'

// Protects private pages. If nobody is signed in, it blurs the page and shows a log in / sign up card.
// Sign up creates the account, shows a "Signed up" popup, then the person logs in.
// After a log in it greets them: "You're in" the first time, "Welcome back" after that.

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { ArrowRight, CheckCircle2, Lock, Mail, Sparkles, UserRound } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useAuthStore } from '@/store/auth'
import { DEMO_ACCOUNT, signInEmail, signUpEmail, firstNameOf, requestPasswordReset, timeGreeting } from '@/lib/email-auth'
import { Spinner } from '@/components/ui/foundation'
import { isDemoMode, getRefreshToken } from '@/lib/api'
import { GoogleSignIn } from '@/components/google-signin'
import { playWelcomeSound } from '@/lib/sounds'
import { wasAwayLong } from '@/lib/auth-api'

// Pages anyone can open without signing in.
const PUBLIC_PREFIXES = ['/', '/account', '/waking-up', '/privacy', '/terms', '/refund', '/shipping', '/contact', '/flatmates']

// Which tab of the auth card is active.
type Mode = 'signin' | 'signup'

// Returns true when the current path does not need a signed in user.
function isPublic(pathname: string) {
  return pathname === '/' || PUBLIC_PREFIXES.some((prefix) => prefix !== '/' && pathname.startsWith(prefix))
}

/**
 * Wraps the app content and decides what to show:
 * the page itself, a welcome screen, a loading message, or the auth card.
 * Protected pages are rendered only for a signed-in user. Without a login only the auth card shows.
 */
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
  // A friendly note, like "we emailed you a reset link".
  const [info, setInfo] = useState<string | null>(null)
  const [welcome, setWelcome] = useState<{ name: string; isNew: boolean } | null>(null)
  // Shown after a successful sign up, with a button to go to the log in form.
  const [signedUp, setSignedUp] = useState(false)
  const [sendingReset, setSendingReset] = useState(false)
  const reduceMotion = useReducedMotion()

  // Public pages render straight away.
  if (isPublic(pathname)) return <>{children}</>
  // Just signed in: show a friendly welcome screen first.
  if (user && welcome)
    return (
      <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#f4efe6] px-5 py-12 text-[#111]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-16 size-72 rounded-full bg-[#c8ff3d]/50 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-16 size-80 rounded-full bg-[#bfe3ff]/70 blur-3xl"
        />
        {/* Welcome card: icon, greeting with the user name, and a continue button */}
        <motion.section
          initial={reduceMotion ? false : { opacity: 0, y: 28, rotateX: -12, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 90, damping: 16 }}
          style={{ transformPerspective: 1000 }}
          className="relative w-full max-w-xl rounded-[2rem] border-2 border-[#111] bg-white/80 p-8 text-center shadow-[10px_10px_0_#111] backdrop-blur-xl sm:p-12"
        >
          <motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { rotate: [0, -8, 8, 0], y: [0, -5, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="mx-auto mb-8 grid size-20 place-items-center rounded-3xl border-2 border-[#111] bg-[#c8ff3d] shadow-[5px_5px_0_#111]"
          >
            <Sparkles size={34} aria-hidden="true" />
          </motion.div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.22em] text-[#111]/55">
            {timeGreeting()} · {welcome.isNew ? 'a new chapter' : 'good to see you again'}
          </p>
          <h1 className="mt-4 font-display text-5xl font-black leading-[.92] tracking-[-.06em] sm:text-7xl">
            {welcome.isNew ? <>You&apos;re in,</> : <>Welcome back,</>}
            <br />
            <span className="text-[#ff4d2e]">{welcome.name}.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-sm text-base leading-relaxed text-[#111]/65">
            {welcome.isNew
              ? `${timeGreeting()}! Your next great flatmate story starts right here.`
              : `${timeGreeting()}! Your matches and chats are right where you left them.`}
          </p>
          <motion.button
            type="button"
            onClick={() => {
              playWelcomeSound()
              setWelcome(null)
            }}
            whileHover={reduceMotion ? undefined : { scale: 1.06, rotate: -2 }}
            whileTap={reduceMotion ? undefined : { scale: 0.95 }}
            aria-label="Continue to Flatfit"
            className="mx-auto mt-9 grid size-16 place-items-center rounded-full border-2 border-[#111] bg-[#ff4d2e] text-white shadow-[4px_4px_0_#111] transition-shadow hover:shadow-[2px_2px_0_#111] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111]"
          >
            <ArrowRight size={28} aria-hidden="true" />
          </motion.button>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-[#111]/50">
            Tap to step inside
          </p>
        </motion.section>
      </main>
    )
  // Signed in and welcomed: show the real page.
  if (user) return <>{children}</>
  // Until we know whether a saved session exists, show the plain restore screen. A brand new visitor has
  // nothing to restore, so this lasts only an instant before the login card.
  if (!sessionHydrated) return <RestoringSession />

  // Validates the form, then signs the user in or creates the account.
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!email.includes('@') || password.length < 6 || (mode === 'signup' && name.trim().length < 2)) {
      setError(
        mode === 'signup'
          ? 'Add your name, a valid email, and a password with at least 6 characters.'
          : 'Enter a valid email and a password with at least 6 characters.',
      )
      return
    }
    try {
      setBusy(true)
      if (mode === 'signup') {
        await signUpEmail(email, password, name.trim())
        setPassword('')
        setSignedUp(true)
        return
      }
      const session = await signInEmail(email, password)
      setWelcome({ name: firstNameOf(session), isNew: session.isNewUser })
      playWelcomeSound()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authentication failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  // Signs in with the shared demo account. Only offered when the API is in demo mode.
  async function handleDemoSignIn() {
    setError(null)
    try {
      setBusy(true)
      const session = await signInEmail(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password)
      setWelcome({ name: firstNameOf(session), isNew: false })
      playWelcomeSound()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Demo sign-in failed')
    } finally {
      setBusy(false)
    }
  }

  // Demo mode means the real account service is not reachable.
  const demoMode = isDemoMode()
  // Builds the class list for a tab button, highlighting the active one.
  const tabClass = (active: boolean) =>
    `flex-1 border-b-2 px-3 py-3 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors ${active ? 'border-[#ff4d2e] text-[#ff4d2e]' : 'border-transparent text-[#111]/50 hover:text-[#111]'}`

  return (
    <div className="relative">
      {/* Decorative backdrop only. The protected page is never rendered without a login, so none of its
          code runs and it makes no API calls. */}
      <div aria-hidden="true" className="pointer-events-none min-h-screen overflow-hidden bg-[#f4efe6]">
        <div className="absolute -left-24 top-24 size-80 rounded-full bg-[#c8ff3d]/60 blur-3xl" />
        <div className="absolute -right-16 bottom-10 size-96 rounded-full bg-[#bfe3ff]/80 blur-3xl" />
        <div className="absolute left-1/3 top-1/2 size-64 rounded-full bg-[#ff4d2e]/20 blur-3xl" />
      </div>
      {/* Auth card overlay */}
      <div data-scroll-lock className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#111]/55 px-4 py-8 backdrop-blur-sm sm:px-6">
        <section
          aria-labelledby="auth-title"
          className="w-full max-w-md rounded-[1.75rem] border-2 border-[#111] bg-[#f4efe6] p-6 shadow-[8px_8px_0_#111] md:p-8"
        >
          {/* Header: tagline, title and subtitle change with the active tab */}
          <p className="text-center font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e]">
            A better kind of home starts here
          </p>
          <h1
            id="auth-title"
            className="mt-3 text-center font-display text-3xl font-extrabold tracking-[-.04em]"
          >
            {mode === 'signup' ? 'Meet your next flatmate.' : 'Log in to Flatfit.'}
          </h1>
          <p className="mt-2 text-center text-sm text-[#111]/60">
            {mode === 'signup'
              ? 'Create your account and tell us how you live.'
              : 'Sign in to pick up where you left off.'}
          </p>

          {/* Tabs: switch between log in and sign up */}
          <div className="mt-6 flex border-b-2 border-[#111]/15" role="tablist" aria-label="Account access">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => {
                setMode('signin')
                setError(null)
              }}
              className={tabClass(mode === 'signin')}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup')
                setError(null)
              }}
              className={tabClass(mode === 'signup')}
            >
              Sign up
            </button>
          </div>

          {/* Form: name (sign up only), email, password and submit button */}
          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
            {mode === 'signup' && (
              <label className="flex items-center gap-2 rounded-xl border-2 border-[#111] bg-white px-3 py-3">
                <UserRound aria-hidden="true" size={17} />
                <span className="sr-only">Your name</span>
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  minLength={2}
                  required
                />
              </label>
            )}
            <label className="flex items-center gap-2 rounded-xl border-2 border-[#111] bg-white px-3 py-3">
              <Mail aria-hidden="true" size={17} />
              <span className="sr-only">Email address</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email address"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                required
              />
            </label>
            <label className="flex items-center gap-2 rounded-xl border-2 border-[#111] bg-white px-3 py-3">
              <Lock aria-hidden="true" size={17} />
              <span className="sr-only">Password</span>
              <input
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password (6+ characters)"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                minLength={6}
                required
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#111] bg-[#ff4d2e] px-6 py-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white shadow-[4px_4px_0_#111] transition hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none disabled:opacity-60"
            >
              {busy && <Spinner />}
              {busy ? (mode === 'signup' ? 'Creating account…' : 'Logging in…') : mode === 'signup' ? 'Create account' : 'Log in'}
            </button>
          </form>
          {/* Forgot password: emails a reset link to the address typed above */}
          {mode === 'signin' && !demoMode && (
            <button
              type="button"
              disabled={busy || sendingReset}
              onClick={async () => {
                setError(null)
                setInfo(null)
                if (!email.includes('@')) return setError('Type your email above, then tap Forgot password.')
                setSendingReset(true)
                try {
                  await requestPasswordReset(email)
                  setInfo(`If ${email.trim()} has an account, a reset link is on its way. Check your inbox and spam.`)
                } catch (cause) {
                  setError(cause instanceof Error ? cause.message : 'Could not send the link. Try again.')
                } finally {
                  setSendingReset(false)
                }
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 text-center font-mono text-[10px] font-bold uppercase tracking-wider text-[#111]/60 underline-offset-4 hover:text-[#111] hover:underline"
            >
              {sendingReset && <Spinner className="size-3" />}
              {sendingReset ? 'Sending link…' : 'Forgot password?'}
            </button>
          )}

          {/* Continue with Google, under the form */}
          {!demoMode && (
            <GoogleSignIn
              onSignedIn={(first, isNew) => {
                setError(null)
                setWelcome({ name: first, isNew })
                playWelcomeSound()
              }}
              onError={setError}
            />
          )}

          {/* Demo account box, only shown when the API is in demo mode */}
          {demoMode && (
            <section
              className="mt-5 rounded-xl border-2 border-dashed border-[#111]/30 bg-white/70 p-4"
              aria-label="Demo account"
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#111]/60">
                Demo access · account service unavailable
              </p>
              <p className="mt-2 font-mono text-xs">{DEMO_ACCOUNT.email}</p>
              <p className="mt-1 font-mono text-xs">{DEMO_ACCOUNT.password}</p>
              <button
                type="button"
                onClick={handleDemoSignIn}
                disabled={busy}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-[#111] bg-[#c8ff3d] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider shadow-[3px_3px_0_#111] transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none disabled:opacity-60"
              >
                {busy && <Spinner />} Explore with demo
              </button>
              <p className="mt-2 text-center font-mono text-[10px] leading-relaxed text-[#111]/60">
                Demo activity is separate from your real account.
              </p>
            </section>
          )}
          {info && (
            <p role="status" className="mt-4 rounded-lg bg-[#c8ff3d]/40 px-3 py-2 text-center text-sm text-[#111]">
              {info}
            </p>
          )}
          {/* Error message from validation or the server */}
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-[#ff4d2e]/10 px-3 py-2 text-center text-sm text-[#a32f1d]"
            >
              {error}
            </p>
          )}
          {/* Sign up worked: confirm it, then send the person to the log in form with their email filled in */}
          {signedUp && (
            <div role="dialog" aria-modal="true" aria-labelledby="signedup-title" className="fixed inset-0 z-[60] grid place-items-center bg-[#111]/60 px-5">
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, scale: 0.9, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 160, damping: 18 }}
                className="w-full max-w-sm rounded-[1.5rem] border-2 border-[#111] bg-white p-7 text-center shadow-[8px_8px_0_#111]"
              >
                <CheckCircle2 aria-hidden="true" size={48} className="mx-auto text-[#1f9d55]" />
                <h2 id="signedup-title" className="mt-4 font-display text-2xl font-extrabold tracking-[-.03em]">
                  Signed up successfully
                </h2>
                <p className="mt-2 text-sm text-[#111]/65">
                  Your account for <b>{email.trim()}</b> is ready. Sign in to start finding flatmates.
                  We also emailed you a link to confirm your address.
                </p>
                <button
                  type="button"
                  autoFocus
                  onClick={() => {
                    setSignedUp(false)
                    setMode('signin')
                    setError(null)
                  }}
                  className="mt-6 w-full rounded-xl border-2 border-[#111] bg-[#ff4d2e] px-6 py-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white shadow-[4px_4px_0_#111] transition hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
                >
                  Sign in
                </button>
              </motion.div>
            </div>
          )}
          {/* Link back to the landing page */}
          <button
            type="button"
            onClick={() => router.push('/')}
            className="mt-5 block w-full text-center font-mono text-[10px] uppercase tracking-wider text-[#111]/60 hover:text-[#111]"
          >
            Back to home
          </button>
        </section>
      </div>
    </div>
  )
}

/**
 * Shown while a saved session is restored. After a normal refresh it is just the plain background for a
 * moment (no text, no "welcome"). Only someone coming back after a long break sees "Restoring your session…".
 * The server render and the first browser render are both plain, so nothing flickers.
 */
export function RestoringSession() {
  const reduceMotion = useReducedMotion()
  const [showText, setShowText] = useState(false)
  useEffect(() => setShowText(!!getRefreshToken() && wasAwayLong()), [])
  return (
    <div role="status" aria-busy="true" className="fixed inset-0 z-50 grid place-items-center bg-[#f4efe6] px-6 text-center">
      <span className="sr-only">Loading</span>
      {showText && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 140, damping: 18 }}
        >
          <motion.span
            aria-hidden="true"
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="mx-auto block size-8 rounded-full border-[3px] border-[#111]/15 border-t-[#ff4d2e]"
          />
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[.18em] text-[#111]/60">Restoring your session…</p>
        </motion.div>
      )}
    </div>
  )
}
