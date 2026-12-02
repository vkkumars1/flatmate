'use client'

// Live match requests. When someone online likes or boosts me, the server sends "like:received" and this
// pop-up asks whether to accept. Accepting makes the match on both phones; declining is a pass.

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Heart, X, Zap } from 'lucide-react'
import { getSocket } from '@/lib/socket'
import { respondToLike, type LikeRequest } from '@/lib/mock-api'
import { useAuthStore } from '@/store/auth'
import { Avatar } from '@/components/avatar'
import { Burst } from '@/components/ui/motion-kit'
import { haptic, spring } from '@/lib/motion'
import { playMatchSound, playMessageSound } from '@/lib/sounds'

/** Listens for match requests on every page and shows them one at a time. */
export function MatchRequests() {
  const user = useAuthStore((s) => s.user)
  const router = useRouter()
  const pathname = usePathname()
  const reduce = useReducedMotion()
  // Requests waiting to be answered, oldest first. One is shown at a time.
  const [queue, setQueue] = useState<LikeRequest[]>([])
  const [busy, setBusy] = useState(false)
  const current = queue[0]

  useEffect(() => {
    if (!user) return
    const socket = getSocket()
    const onLike = (r: LikeRequest) => {
      playMessageSound(true)
      haptic([15, 40, 15])
      setQueue((q) => (q.some((x) => x.fromUserId === r.fromUserId) ? q : [...q, r]))
    }
    socket.on('like:received', onLike)
    return () => {
      socket.off('like:received', onLike)
    }
  }, [user])

  // Sends the answer for the request on screen, then moves on to the next one.
  async function answer(accept: boolean) {
    if (!current || busy) return
    setBusy(true)
    try {
      const res = await respondToLike(current.fromUserId, accept)
      if (accept && res.matched) {
        playMatchSound()
        // On /discover the match pop-up shows from the "match" event. Elsewhere, open the chat.
        if (res.matchId && !pathname.startsWith('/discover')) router.push(`/matches/${res.matchId}`)
      }
    } catch {
      // Already answered or they left: just drop the request.
    } finally {
      setBusy(false)
      setQueue((q) => q.slice(1))
    }
  }

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          key={current.fromUserId}
          data-scroll-lock
          className="fixed inset-0 z-[96] grid place-items-center bg-[#111]/60 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="request-title"
            className="relative w-full max-w-sm rounded-[28px] border-2 border-[#111] bg-[#f4efe6] p-6 text-center shadow-[10px_10px_0_#111]"
            initial={reduce ? { opacity: 0 } : { y: 80, scale: 0.7, rotate: -6, opacity: 0 }}
            animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
            exit={{ y: 40, scale: 0.9, opacity: 0 }}
            transition={spring.bouncy}
          >
            <span
              className={`absolute -right-3 -top-3 rotate-6 rounded-full border-2 border-[#111] px-3 py-1 font-mono text-[10px] font-black uppercase shadow-[3px_3px_0_#111] ${current.boosted ? 'bg-[#f8d765]' : 'bg-[#ff4d2e] text-white'}`}
            >
              {current.boosted ? '⚡ Boosted you' : 'Likes you'}
            </span>
            {/* Their avatar with a pulsing ring */}
            <div className="relative mx-auto grid size-32 place-items-center">
              <Burst burstKey={current.fromUserId} count={18} spread={130} />
              {!reduce && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-4 border-[#ff4d2e]"
                  animate={{ scale: [1, 1.25], opacity: [0.8, 0] }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                />
              )}
              <div className="size-28 overflow-hidden rounded-full border-2 border-[#111] bg-[#bfe3ff]">
                <Avatar
                  src={current.avatar}
                  seed={current.fromUserId}
                  gender={current.gender}
                  name={current.name}
                  className="size-full object-cover"
                />
              </div>
            </div>
            <p className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e]">
              Match request
            </p>
            <h2 id="request-title" className="mt-1 font-display text-3xl font-extrabold tracking-[-.05em]">
              from {current.name}
              {current.age ? `, ${current.age}` : ''}
            </h2>
            <p className="mt-1 text-sm text-[#111]/65">
              {[current.occupation, current.city].filter(Boolean).join(' · ') || 'Wants to be your flatmate'}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <motion.button
                type="button"
                disabled={busy}
                whileTap={{ scale: 0.94 }}
                onClick={() => void answer(false)}
                className="flex items-center justify-center gap-2 rounded-full border-2 border-[#111] bg-white py-3.5 font-bold shadow-[3px_3px_0_#111] disabled:opacity-60"
              >
                <X size={18} /> Decline
              </motion.button>
              <motion.button
                type="button"
                autoFocus
                disabled={busy}
                whileTap={{ scale: 0.94 }}
                whileHover={reduce ? undefined : { y: -2 }}
                onClick={() => void answer(true)}
                className="flex items-center justify-center gap-2 rounded-full border-2 border-[#111] bg-[#ff4d2e] py-3.5 font-bold text-white shadow-[3px_3px_0_#111] disabled:opacity-60"
              >
                {current.boosted ? <Zap size={18} fill="currentColor" /> : <Heart size={18} fill="currentColor" />}
                Accept
              </motion.button>
            </div>
            {queue.length > 1 && (
              <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-[#111]/50">
                +{queue.length - 1} more waiting
              </p>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
