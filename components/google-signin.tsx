'use client'

// "Continue with Google" section shown under the login / sign up form.
// It loads Google's sign in script only when this section appears, and renders Google's own button
// (the only kind that gives us a verified ID token), wrapped in our animated card.

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { signInWithGoogle, firstNameOf } from '@/lib/email-auth'
import { playLoginSound } from '@/lib/sounds'

// The public OAuth client id. It is not a secret; the env var wins when set.
const CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  '238176158151-dcb4vf28j0v0ku4jer1kgi8o7pgjleqp.apps.googleusercontent.com'

type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }) => void
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

// The one shared load of Google's script.
let scriptPromise: Promise<void> | null = null
/** Adds Google's script to the page once. If it fails to load, the next call tries again. */
function loadGoogleScript() {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      scriptPromise = null
      reject(new Error('Could not load Google sign in'))
    }
    document.head.appendChild(s)
  })
  return scriptPromise
}

/** The Google section. Calls onSignedIn with the user's first name after a successful sign in. */
export function GoogleSignIn({
  onSignedIn,
  onError,
}: {
  onSignedIn: (firstName: string, isNewUser: boolean) => void
  onError: (message: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const reduceMotion = useReducedMotion()
  // Keep the latest callbacks without re-rendering Google's button.
  const cb = useRef({ onSignedIn, onError })
  cb.current = { onSignedIn, onError }

  useEffect(() => {
    let alive = true
    loadGoogleScript()
      .then(() => {
        if (!alive || !box.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: async ({ credential }) => {
            setBusy(true)
            try {
              const result = await signInWithGoogle(credential)
              playLoginSound()
              cb.current.onSignedIn(firstNameOf(result), result.isNewUser)
            } catch (e) {
              cb.current.onError(e instanceof Error ? e.message : 'Google sign in failed. Please try again.')
            } finally {
              setBusy(false)
            }
          },
        })
        window.google.accounts.id.renderButton(box.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'left',
          width: Math.min(box.current.offsetWidth || 320, 400),
        })
        setReady(true)
      })
      .catch(() => alive && cb.current.onError('Google sign in could not load. Check your connection.'))
    return () => {
      alive = false
    }
  }, [])

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 140, damping: 18, delay: 0.15 }}
      className="mt-5"
    >
      {/* "or" divider */}
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-[#111]/15" />
        <span className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#111]/45">or</span>
        <span className="h-px flex-1 bg-[#111]/15" />
      </div>
      <motion.div
        whileHover={reduceMotion ? undefined : { y: -2 }}
        className="relative mt-4 overflow-hidden rounded-2xl border-2 border-[#111] bg-white p-3 shadow-[4px_4px_0_#111] transition-shadow hover:shadow-[6px_6px_0_#111]"
      >
        {/* A soft shimmer runs across the card while Google's button loads */}
        {!ready && (
          <div className="flex h-10 items-center justify-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111]/55">
            <motion.span
              aria-hidden="true"
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              className="size-4 rounded-full border-2 border-[#111]/20 border-t-[#ff4d2e]"
            />
            Continue with Google
          </div>
        )}
        <div
          ref={box}
          onClick={() => playLoginSound()}
          className={`flex min-h-10 justify-center ${ready ? '' : 'absolute inset-0 opacity-0'} ${busy ? 'pointer-events-none opacity-50' : ''}`}
        />
        {busy && (
          <p role="status" className="mt-2 text-center font-mono text-[10px] uppercase tracking-wider text-[#111]/55">
            Signing you in…
          </p>
        )}
      </motion.div>
      <p className="mt-2 text-center text-[11px] text-[#111]/50">One tap. No new password to remember.</p>
    </motion.div>
  )
}
