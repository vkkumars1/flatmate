'use client'

// Two friendly pop-ups at the bottom of the screen:
// 1. "Install FlatFit" with the logo, when someone opens the site in a phone browser. If the browser offers its
//    own install dialog (Chrome on Android), the button opens it. Otherwise (every iPhone browser, Samsung
//    Internet, in-app browsers) Apple/the browser does not let a site install itself, so the button shows the
//    exact taps for that phone instead.
// 2. "Turn on notifications" once someone is logged in, so likes, matches and messages reach their phone.
// Each one, once closed, stays away for 3 days.

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Bell, Share, SquarePlus, X } from 'lucide-react'
import { useAuthStore } from '@/store/auth'
import { canPush, enablePush, pushKey, registerServiceWorker } from '@/lib/push'
import { Spinner } from '@/components/ui/foundation'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const SNOOZE = 3 * 24 * 3600_000
const snoozed = (k: string) => {
  try {
    return Date.now() - Number(localStorage.getItem(k) ?? 0) < SNOOZE
  } catch {
    return false
  }
}
const snooze = (k: string) => {
  try {
    localStorage.setItem(k, String(Date.now()))
  } catch {}
}
const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function AppPrompts() {
  const user = useAuthStore((s) => s.user)
  const reduce = useReducedMotion()
  const [install, setInstall] = useState<InstallEvent | null>(null)
  // Which phone we are on, for the manual steps. null on a computer.
  const [phone, setPhone] = useState<'ios' | 'android' | null>(null)
  const [steps, setSteps] = useState(false)
  const [showInstall, setShowInstall] = useState(false)
  const [showNotify, setShowNotify] = useState(false)
  const [busy, setBusy] = useState(false)

  // Install banner: wait for the browser's install event (or detect iPhone Safari), then show after 4 s.
  useEffect(() => {
    registerServiceWorker()
    if (standalone() || snoozed('ff.install')) return
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstall(e as InstallEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    const ua = navigator.userAgent
    // iPadOS reports itself as a Mac, so a touch screen on "Macintosh" also counts as iOS.
    const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
    setPhone(ios ? 'ios' : /android/i.test(ua) ? 'android' : null)
    const t = window.setTimeout(() => setShowInstall(true), 4000)
    const done = () => setShowInstall(false)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', done)
      window.clearTimeout(t)
    }
  }, [])

  // Notification card: only for a logged-in user, when the browser can do it and has not been asked yet.
  useEffect(() => {
    if (!user || !canPush() || Notification.permission !== 'default' || snoozed('ff.notify')) return
    let alive = true
    const t = window.setTimeout(() => {
      pushKey()
        .then((k) => alive && k && setShowNotify(true))
        .catch(() => undefined)
    }, 6000)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [user])

  const installVisible = showInstall && (install || phone) && !showNotify
  const card =
    'fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-md rounded-2xl border-2 border-[#111] bg-white p-4 text-[#111] shadow-[6px_6px_0_#111] md:bottom-6'
  const anim = reduce
    ? {}
    : { initial: { y: 120, opacity: 0 }, animate: { y: 0, opacity: 1 }, exit: { y: 120, opacity: 0 }, transition: { type: 'spring' as const, stiffness: 260, damping: 24 } }

  return (
    <AnimatePresence>
      {installVisible && (
        <motion.div key="install" role="dialog" aria-label="Install FlatFit" className={card} {...anim}>
          <button
            aria-label="Close"
            onClick={() => {
              snooze('ff.install')
              setShowInstall(false)
            }}
            className="absolute right-2 top-2 p-2 text-[#111]/50 hover:text-[#111]"
          >
            <X size={16} />
          </button>
          <div className="flex items-center gap-3 pr-6">
            <motion.img
              src="/pwa-icon?size=192"
              alt=""
              className="size-14 shrink-0 rounded-2xl border-2 border-[#111]"
              animate={reduce ? undefined : { rotate: [0, -6, 6, 0] }}
              transition={{ duration: 1.2, delay: 0.5, repeat: 2, repeatDelay: 2 }}
            />
            <div>
              <p className="font-display text-xl font-extrabold leading-tight">Get the FlatFit app</p>
              <p className="text-sm text-[#111]/65">Free, one tap from your home screen. No app store needed.</p>
            </div>
          </div>
          <button
            onClick={async () => {
              if (!install) return setSteps((v) => !v)
              await install.prompt()
              const { outcome } = await install.userChoice
              if (outcome !== 'accepted') snooze('ff.install')
              setInstall(null)
              setShowInstall(false)
            }}
            aria-expanded={install ? undefined : steps}
            className="mt-3 w-full rounded-xl border-2 border-[#111] bg-[#ff4d2e] py-3 font-mono text-[11px] font-bold uppercase tracking-wider text-white shadow-[3px_3px_0_#111] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            {install ? 'Install app' : steps ? 'Hide steps' : 'Install app'}
          </button>
          {!install && steps && (
            <ol className="mt-3 space-y-2 rounded-xl bg-[#f4efe6] p-3 text-sm">
              {phone === 'ios' ? (
                <>
                  <li className="flex items-start gap-2">
                    <b className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#111] text-[10px] text-white">1</b>
                    <span className="leading-relaxed">Tap <Share size={15} className="inline align-[-2px] text-[#0a84ff]" aria-label="Share" /> <b>Share</b> in the browser bar
                    (in Safari it may be under <b>•••</b>).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <b className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#111] text-[10px] text-white">2</b>
                    <span className="leading-relaxed">Scroll down, tap <SquarePlus size={15} className="inline align-[-2px]" aria-hidden="true" /> <b>Add to Home Screen</b>.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <b className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#111] text-[10px] text-white">3</b>
                    <span className="leading-relaxed">Tap <b>Add</b>. FlatFit appears with its logo.</span>
                  </li>
                </>
              ) : (
                <>
                  <li className="flex items-start gap-2">
                    <b className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#111] text-[10px] text-white">1</b>
                    <span className="leading-relaxed">Tap the browser menu <b>⋮</b> (top or bottom right).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <b className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#111] text-[10px] text-white">2</b>
                    <span className="leading-relaxed">Tap <b>Install app</b> or <b>Add to Home screen</b>, then <b>Install</b>.</span>
                  </li>
                </>
              )}
            </ol>
          )}
        </motion.div>
      )}
      {showNotify && (
        <motion.div key="notify" role="dialog" aria-label="Turn on notifications" className={card} {...anim}>
          <button
            aria-label="Close"
            onClick={() => {
              snooze('ff.notify')
              setShowNotify(false)
            }}
            className="absolute right-2 top-2 p-2 text-[#111]/50 hover:text-[#111]"
          >
            <X size={16} />
          </button>
          <div className="flex items-center gap-3 pr-6">
            <motion.span
              className="grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-[#111] bg-[#c8ff3d]"
              animate={reduce ? undefined : { rotate: [0, -14, 14, -8, 8, 0] }}
              transition={{ duration: 0.9, delay: 0.4, repeat: Infinity, repeatDelay: 2.5 }}
            >
              <Bell size={24} />
            </motion.span>
            <div>
              <p className="font-display text-xl font-extrabold leading-tight">Don&apos;t miss a match 🔔</p>
              <p className="text-sm text-[#111]/65">Get a ping when someone likes you or sends a message.</p>
            </div>
          </div>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await enablePush().catch(() => false)
              snooze('ff.notify')
              setBusy(false)
              setShowNotify(false)
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#111] bg-[#ff4d2e] py-3 font-mono text-[11px] font-bold uppercase tracking-wider text-white shadow-[3px_3px_0_#111] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-70"
          >
            {busy && <Spinner />} Turn on notifications
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
