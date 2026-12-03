'use client'

// Two friendly pop-ups at the bottom of the screen:
// 1. "Install FlatFit" with the logo, when someone opens the site in a browser (Android/Chrome use the real
//    install dialog; iPhone shows the two taps: Share, then Add to Home Screen).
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
  const [ios, setIos] = useState(false)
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
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent)
    setIos(isIos)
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

  const installVisible = showInstall && (install || ios) && !showNotify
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
          {install ? (
            <button
              onClick={async () => {
                await install.prompt()
                const { outcome } = await install.userChoice
                if (outcome !== 'accepted') snooze('ff.install')
                setInstall(null)
                setShowInstall(false)
              }}
              className="mt-3 w-full rounded-xl border-2 border-[#111] bg-[#ff4d2e] py-3 font-mono text-[11px] font-bold uppercase tracking-wider text-white shadow-[3px_3px_0_#111] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              Install app
            </button>
          ) : (
            <p className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl bg-[#f4efe6] px-3 py-2.5 text-sm">
              Tap <Share size={16} className="text-[#0a84ff]" aria-label="Share" /> below, then
              <SquarePlus size={16} aria-hidden="true" /> <b>Add to Home Screen</b>
            </p>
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
