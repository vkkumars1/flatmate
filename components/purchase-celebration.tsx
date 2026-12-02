'use client'
// "Hurray, plan added!" popup shown right after a successful payment.
// It shows what was bought (+40 swipes, Unlimited for 30 days, or a boost pack), counts them up, and sends the
// user straight back to swiping on the same page, with their deck and progress exactly where they left it.

import { useEffect } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion'
import { Infinity as InfinityIcon, Ticket, Zap } from 'lucide-react'
import { Burst } from '@/components/ui/motion-kit'
import { haptic, spring } from '@/lib/motion'
import { playCelebrationSound } from '@/lib/sounds'
import type { PurchaseResult } from '@/lib/payments-api'

/** Shows the celebration for one purchase. `result` null means closed. */
export function PurchaseCelebration({
  result,
  onContinue,
}: {
  result: PurchaseResult | null
  onContinue: () => void
}) {
  const reduce = useReducedMotion()
  const unlimited = result?.bought === 'BOOST'
  // Boost packs celebrate boosts instead of swipes.
  const boosts = !!result?.bought.startsWith('BOOSTS_')
  const added = (boosts ? result?.addedBoosts : result?.addedSwipes) ?? 0

  // The big number counts up from 0 to the swipes added, like coins dropping into a wallet.
  const count = useMotionValue(0)
  const shown = useTransform(count, (v) => `+${Math.round(v)}`)

  // On open: play the sound, buzz the phone, and start the count.
  useEffect(() => {
    if (!result) return
    playCelebrationSound()
    haptic([20, 60, 20, 60, 40])
    count.set(0)
    const run = animate(count, added, { duration: reduce ? 0 : 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.35 })
    return () => run.stop()
  }, [result, added, count, reduce])

  // Escape or Enter continues, so keyboard users are not stuck.
  useEffect(() => {
    if (!result) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') onContinue()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [result, onContinue])

  const until = result?.planExpiresAt
    ? new Date(result.planExpiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    : null

  return (
    <AnimatePresence>
      {result && (
        <motion.div
          key="purchase"
          role="dialog"
          aria-modal="true"
          aria-labelledby="purchase-title"
          data-scroll-lock
          className="fixed inset-0 z-[95] flex overflow-y-auto overflow-x-hidden overscroll-contain bg-[#111]/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="relative m-auto w-full max-w-sm overflow-visible rounded-[28px] border-2 border-[#111] bg-[#f4efe6] p-6 text-center shadow-[10px_10px_0_#111]"
            initial={reduce ? { opacity: 0 } : { y: 120, scale: 0.6, rotate: 6, opacity: 0 }}
            animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
            exit={{ y: 40, scale: 0.9, opacity: 0 }}
            transition={spring.bouncy}
          >
            {/* Ribbon across the top corner */}
            <motion.span
              className="absolute -right-3 -top-3 rotate-6 rounded-full border-2 border-[#111] bg-[#ff4d2e] px-3 py-1 font-mono text-[10px] font-black uppercase tracking-wider text-white shadow-[3px_3px_0_#111]"
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 6 }}
              transition={{ ...spring.bouncy, delay: 0.5 }}
            >
              {boosts ? 'Boost added' : 'Plan added'}
            </motion.span>

            {/* Tickets fanning out, with confetti bursting behind them */}
            <div className="relative mx-auto mt-2 grid h-32 place-items-center">
              <Burst burstKey={result.bought + String(result.swipesLeft)} count={26} spread={170} />
              {[-1, 0, 1].map((i) => (
                <motion.span
                  key={i}
                  aria-hidden="true"
                  className={`absolute grid h-24 w-20 place-items-center rounded-2xl border-2 border-[#111] shadow-[4px_4px_0_#111] ${i === 0 ? 'z-10 bg-[#c8ff3d]' : boosts ? 'bg-[#f8d765]' : 'bg-[#bfe3ff]'}`}
                  initial={{ y: 60, rotate: 0, opacity: 0 }}
                  animate={{ y: i === 0 ? -6 : 4, rotate: i * 14, x: i * 34, opacity: 1 }}
                  transition={{ ...spring.bouncy, delay: 0.15 + (i + 1) * 0.07 }}
                >
                  {i === 0 &&
                    (boosts ? (
                      <Zap size={32} strokeWidth={2.5} fill="#f8d765" />
                    ) : unlimited ? (
                      <InfinityIcon size={34} strokeWidth={2.5} />
                    ) : (
                      <Ticket size={30} strokeWidth={2.5} />
                    ))}
                </motion.span>
              ))}
            </div>

            <motion.p
              className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e]"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              Payment successful
            </motion.p>
            <motion.h2
              id="purchase-title"
              className="mt-1 font-display text-[2.6rem] font-extrabold leading-[.95] tracking-[-.06em]"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ ...spring.bouncy, delay: 0.35 }}
            >
              Hurray! 🎉
            </motion.h2>

            {/* What they got */}
            {unlimited ? (
              <motion.div
                className="mt-3"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <p className="font-display text-3xl font-extrabold tracking-[-.04em]">Unlimited swipes</p>
                <p className="mt-1 text-sm text-[#111]/70">
                  {until ? `Active until ${until}. Swipe as much as you like.` : 'Swipe as much as you like.'}
                </p>
              </motion.div>
            ) : (
              <motion.div
                className="mt-3"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <p className="font-display text-6xl font-extrabold tabular-nums tracking-[-.06em] text-[#ff4d2e]">
                  <motion.span>{shown}</motion.span>
                </p>
                {boosts ? (
                  <p className="mt-1 text-sm text-[#111]/70">
                    boosts added. You have <b className="text-[#111]">{result.boostsLeft}</b> boosts ready to go.
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-[#111]/70">
                    swipes added. You have <b className="text-[#111]">{result.swipesLeft ?? 0}</b> swipes ready
                    to go.
                  </p>
                )}
              </motion.div>
            )}

            <motion.button
              type="button"
              autoFocus
              onClick={onContinue}
              whileTap={{ scale: 0.95 }}
              whileHover={{ y: -2 }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring.soft, delay: 0.7 }}
              className="mt-6 w-full rounded-full border-2 border-[#111] bg-[#ff4d2e] py-4 font-bold text-white shadow-[4px_4px_0_#111]"
            >
              Continue swiping →
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
