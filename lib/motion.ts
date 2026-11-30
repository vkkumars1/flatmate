// Shared motion settings for the whole app.
// Every screen uses these springs and helpers, so animations feel like one product instead of a mix of styles.

import type { Transition, Variants } from 'framer-motion'

/** Spring presets. Lower damping means more bounce. */
export const spring = {
  // Buttons, chips and small things: quick and a little bouncy.
  snappy: { type: 'spring', stiffness: 520, damping: 30, mass: 0.7 } satisfies Transition,
  // Cards and panels: softer, with a gentle overshoot.
  soft: { type: 'spring', stiffness: 260, damping: 24, mass: 0.9 } satisfies Transition,
  // Big moments like the match popup: slow start, clear bounce.
  bouncy: { type: 'spring', stiffness: 320, damping: 14, mass: 1 } satisfies Transition,
  // Sheets that slide up from the bottom of the screen.
  sheet: { type: 'spring', stiffness: 300, damping: 32 } satisfies Transition,
}

/** Press feedback for anything tappable: shrinks a little and springs back. */
export const tap = { whileTap: { scale: 0.94 }, transition: spring.snappy }

/** A parent that reveals its children one after another. */
export const stagger = (gap = 0.06, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
})

/** A child of `stagger` that rises into place. */
export const rise: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: spring.soft },
}

/** A child of `stagger` that pops in from small. Good for chips and badges. */
export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: { opacity: 1, scale: 1, transition: spring.bouncy },
}

/**
 * Slide between steps in the direction the user is moving, with a little depth.
 * Use with <AnimatePresence custom={direction}>: 1 = forward, -1 = back.
 */
export const stepSlide: Variants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 80 : -80,
    opacity: 0,
    rotateY: direction > 0 ? -12 : 12,
    scale: 0.96,
  }),
  center: { x: 0, opacity: 1, rotateY: 0, scale: 1, transition: spring.soft },
  exit: (direction: number) => ({
    x: direction > 0 ? -80 : 80,
    opacity: 0,
    rotateY: direction > 0 ? 12 : -12,
    scale: 0.96,
    transition: { duration: 0.18 },
  }),
}

/**
 * A tiny vibration on phones that support it (most Android phones; iPhones ignore it).
 * Used on likes, matches and other moments that should feel physical.
 */
export function haptic(pattern: number | number[] = 12) {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return
  try {
    navigator.vibrate(pattern)
  } catch {
    // Some browsers throw when vibration is blocked. It is only a nice extra, so we ignore it.
  }
}
