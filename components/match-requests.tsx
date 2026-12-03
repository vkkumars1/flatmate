'use client'

// Match requests. Requests that arrived while I was away are loaded when the app opens, and new ones arrive
// live over the socket ("like:received"). They are shown as a stack of cards: swipe right or tap Accept to
// match, swipe left or tap Decline to pass. Accepting makes the match on both phones.

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'framer-motion'
import { Heart, X, Zap } from 'lucide-react'
import { Spinner } from '@/components/ui/foundation'
import { getSocket } from '@/lib/socket'
import { getLikeRequests, respondToLike, type LikeRequest } from '@/lib/mock-api'
import { useAuthStore } from '@/store/auth'
import { Avatar } from '@/components/avatar'
import { Burst } from '@/components/ui/motion-kit'
import { haptic, spring } from '@/lib/motion'
import { playMatchSound, playMessageSound } from '@/lib/sounds'

// How far (in px) a card must be dragged sideways to count as an answer.
const SWIPE_DISTANCE = 110

/** Shows waiting and live match requests on every page, as a swipeable stack. */
export function MatchRequests() {
  const user = useAuthStore((s) => s.user)
  const router = useRouter()
  const pathname = usePathname()
  const reduce = useReducedMotion()
  // Requests waiting to be answered. The first one is the top card of the stack.
  const [queue, setQueue] = useState<LikeRequest[]>([])
  // Which button is waiting on the server, so only that one spins.
  const [busy, setBusy] = useState<'accept' | null>(null)
  const current = queue[0]
  // Which way the top card flies off: 1 for accept (right), -1 for decline (left).
  const [exitDir, setExitDir] = useState(1)

  // Load the requests that came in while I was away, once per login.
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let alive = true
    getLikeRequests()
      .then((items) => {
        if (!alive || !items.length) return
        setQueue((q) => [...q, ...items.filter((r) => !q.some((x) => x.fromUserId === r.fromUserId))])
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [userId])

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
    setExitDir(accept ? 1 : -1)
    // Decline needs nothing back from the server: the card goes at once and the answer is sent behind it.
    if (!accept) {
      setQueue((q) => q.slice(1))
      respondToLike(current.fromUserId, false).catch(() => {})
      return
    }
    setBusy('accept')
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
      setBusy(null)
      setQueue((q) => q.slice(1))
    }
  }

  // Dragging the card far enough to a side answers the request, like the swipe deck.
  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x > SWIPE_DISTANCE) void answer(true)
    else if (info.offset.x < -SWIPE_DISTANCE) void answer(false)
  }

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          key="requests"
          data-scroll-lock
          className="fixed inset-0 z-[96] flex overflow-y-auto overflow-x-hidden overscroll-contain bg-[#111]/60 p-4 pb-10 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="relative m-auto w-full max-w-sm">
            {/* The next cards peek out behind the top one, so you can see more are waiting */}
            {queue.slice(1, 3).map((r, i) => (
              <div
                key={r.fromUserId}
                aria-hidden="true"
                className="absolute inset-0 rounded-[28px] border-2 border-[#111] bg-[#f4efe6]"
                style={{
                  transformOrigin: 'bottom center',
                  transform: `translateY(${(i + 1) * 20}px) scale(${1 - (i + 1) * 0.06})`,
                  zIndex: -1 - i,
                }}
              />
            ))}
            <AnimatePresence mode="popLayout" custom={exitDir}>
              <motion.section
                key={current.fromUserId}
                role="dialog"
                aria-modal="true"
                aria-labelledby="request-title"
                className="relative w-full cursor-grab touch-pan-y rounded-[28px] border-2 border-[#111] bg-[#f4efe6] p-6 text-center shadow-[10px_10px_0_#111] active:cursor-grabbing"
                drag={busy ? false : 'x'}
                dragSnapToOrigin
                dragElastic={0.6}
                onDragEnd={onDragEnd}
                whileDrag={{ rotate: 4, scale: 1.02 }}
                custom={exitDir}
                variants={{
                  in: reduce ? { opacity: 0 } : { y: 80, scale: 0.7, rotate: -6, opacity: 0 },
                  shown: { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 },
                  // The answered card flies off to the side it was swiped to.
                  out: (dir: number) => ({ x: dir * 420, rotate: dir * 18, opacity: 0 }),
                }}
                initial="in"
                animate="shown"
                exit="out"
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
                    disabled={!!busy}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => void answer(false)}
                    className="flex items-center justify-center gap-2 rounded-full border-2 border-[#111] bg-white py-3.5 font-bold shadow-[3px_3px_0_#111] disabled:opacity-60"
                  >
                    <X size={18} /> Decline
                  </motion.button>
                  <motion.button
                    type="button"
                    autoFocus
                    disabled={!!busy}
                    whileTap={{ scale: 0.94 }}
                    whileHover={reduce ? undefined : { y: -2 }}
                    onClick={() => void answer(true)}
                    className="flex items-center justify-center gap-2 rounded-full border-2 border-[#111] bg-[#ff4d2e] py-3.5 font-bold text-white shadow-[3px_3px_0_#111] disabled:opacity-60"
                  >
                    {busy === 'accept' ? <Spinner /> : current.boosted ? <Zap size={18} fill="currentColor" /> : <Heart size={18} fill="currentColor" />}
                    Accept
                  </motion.button>
                </div>
                <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-[#111]/50">
                  {queue.length > 1 ? `+${queue.length - 1} more waiting · ` : ''}Swipe right to accept, left to decline
                </p>
              </motion.section>
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
