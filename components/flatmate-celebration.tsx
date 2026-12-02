'use client'

// Full screen celebration shown after a user saves and accepts the house rules with a match.

import { useEffect, useMemo } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Avatar } from '@/components/avatar'
import { playCelebrationSound, playTickSound } from '@/lib/sounds'

// The few details we need to draw each person's avatar and name.
type Person = { id: string; name: string; gender?: string | null; avatar?: string | null }

/**
 * The "you found your flatmate" moment after Save and Accept.
 * Both avatars slide together, confetti falls, the agreed house rules tick in one by one with a tick sound,
 * and a celebration chime plays. If the other side has not accepted yet, it says so instead of over-promising.
 */
export function FlatmateCelebration({
  open,
  onClose,
  me,
  them,
  rules,
  bothAccepted,
}: {
  open: boolean
  onClose: () => void
  me: Person
  them: Person
  rules: string[]
  bothAccepted: boolean
}) {
  const reduce = useReducedMotion()
  // Show at most five rules, or a simple fallback line when there are none.
  const shown = rules.length ? rules.slice(0, 5) : ['House rules saved']

  // On open: play the chime, schedule one tick per rule, and let Escape close the dialog.
  // It runs once per opening on purpose, so the sounds do not replay on every render.
  useEffect(() => {
    if (!open) return
    playCelebrationSound()
    const timers = shown.map((_, i) => window.setTimeout(playTickSound, 450 + i * 220))
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      timers.forEach(window.clearTimeout)
      window.removeEventListener('keydown', onKey)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps -- play once per opening

  // Confetti pieces are built once per opening so they do not jump around on re-render.
  // The values come from the index, not Math.random, so they stay the same between renders.
  // No confetti when the user prefers reduced motion.
  const confetti = useMemo(
    () =>
      Array.from({ length: reduce ? 0 : 36 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: (i % 12) * 0.08,
        duration: 2.4 + (i % 5) * 0.35,
        rotate: (i * 47) % 360,
        color: ['#ff4d2e', '#c8ff3d', '#bfe3ff', '#f8d765', '#e5d4ff'][i % 5],
        size: 6 + (i % 4) * 3,
        round: i % 3 === 0,
      })),
    [reduce, open],
  )

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="celebrate"
          role="dialog"
          aria-modal="true"
          aria-labelledby="celebrate-title"
          data-scroll-lock
          className="fixed inset-0 z-[90] flex overflow-y-auto overflow-x-hidden overscroll-contain bg-[#111]/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          {/* Falling confetti */}
          {confetti.map((piece, i) => (
            <motion.span
              key={i}
              aria-hidden="true"
              className="pointer-events-none fixed top-0"
              style={{
                left: `${piece.left}%`,
                width: piece.size,
                height: piece.round ? piece.size : piece.size * 1.8,
                background: piece.color,
                borderRadius: piece.round ? 999 : 2,
              }}
              initial={{ y: -40, rotate: 0, opacity: 1 }}
              animate={{ y: '105vh', rotate: piece.rotate + 540, opacity: [1, 1, 0.8] }}
              transition={{ duration: piece.duration, delay: piece.delay, ease: 'easeIn' }}
            />
          ))}

          {/* Card. Clicks inside it do not close the dialog. */}
          <motion.div
            onClick={(event) => event.stopPropagation()}
            className="relative m-auto w-full max-w-md rounded-[28px] border-2 border-[#111] bg-[#f4efe6] p-6 text-center shadow-[10px_10px_0_#111] md:p-8"
            initial={reduce ? { opacity: 0 } : { scale: 0.7, rotate: -4, y: 40, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          >
            {/* Both avatars slide in from the sides, with a house badge between them */}
            <div className="relative mx-auto flex h-28 items-center justify-center">
              <motion.div
                initial={{ x: -70, rotate: -18 }}
                animate={{ x: 10, rotate: -6 }}
                transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.15 }}
                className="size-24 overflow-hidden rounded-full border-[3px] border-[#111] bg-[#bfe3ff] shadow-[4px_4px_0_#111]"
              >
                <Avatar
                  src={me.avatar}
                  seed={me.id}
                  gender={me.gender}
                  name={me.name}
                  className="size-full"
                />
              </motion.div>
              <motion.div
                initial={{ x: 70, rotate: 18 }}
                animate={{ x: -10, rotate: 6 }}
                transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.15 }}
                className="size-24 overflow-hidden rounded-full border-[3px] border-[#111] bg-[#ffd4c8] shadow-[4px_4px_0_#111]"
              >
                <Avatar
                  src={them.avatar}
                  seed={them.id}
                  gender={them.gender}
                  name={them.name}
                  className="size-full"
                />
              </motion.div>
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: [0, 1.35, 1] }}
                transition={{ delay: 0.55, duration: 0.5 }}
                className="absolute bottom-0 grid size-11 place-items-center rounded-full border-2 border-[#111] bg-[#ff4d2e] text-xl shadow-[3px_3px_0_#111]"
                aria-hidden="true"
              >
                🏠
              </motion.span>
            </div>

            {/* Title and message change depending on whether both people accepted */}
            <p className="mt-5 font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e]">
              {bothAccepted ? 'Agreement signed by both' : 'Your part is signed'}
            </p>
            <h2
              id="celebrate-title"
              className="mt-2 font-display text-[2.6rem] font-extrabold leading-[.92] tracking-[-.06em]"
            >
              {bothAccepted ? (
                <>
                  Congratulations!
                  <br />
                  You found your flatmate.
                </>
              ) : (
                <>
                  Nice one!
                  <br />
                  Waiting on {them.name.split(' ')[0]}.
                </>
              )}
            </h2>
            <p className="mt-3 text-sm text-[#111]/70">
              {bothAccepted
                ? `You and ${them.name.split(' ')[0]} agreed on how home will work. Time to plan the move 🎉`
                : `We’ll let you know the moment ${them.name.split(' ')[0]} accepts.`}
            </p>

            {/* House rules, each with a check mark that draws itself */}
            <ul className="mx-auto mt-6 max-w-xs space-y-2 text-left">
              {shown.map((rule, i) => (
                <motion.li
                  key={rule}
                  className="flex items-center gap-3 rounded-xl border-2 border-[#111] bg-white px-3 py-2 text-sm font-semibold"
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.22 }}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#2f8a47]">
                    <svg
                      viewBox="0 0 24 24"
                      className="size-4"
                      fill="none"
                      stroke="white"
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <motion.path
                        d="M5 12.5l4.5 4.5L19 7.5"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ delay: 0.5 + i * 0.22, duration: 0.35 }}
                      />
                    </svg>
                  </span>
                  {rule}
                </motion.li>
              ))}
            </ul>

            {/* Close button appears after the last rule */}
            <motion.button
              type="button"
              onClick={onClose}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + shown.length * 0.22 }}
              className="mt-7 w-full rounded-full border-2 border-[#111] bg-[#ff4d2e] py-4 font-bold text-white shadow-[4px_4px_0_#111] transition active:translate-x-1 active:translate-y-1 active:shadow-none"
            >
              {bothAccepted ? 'Back to chat' : 'Got it'}
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
