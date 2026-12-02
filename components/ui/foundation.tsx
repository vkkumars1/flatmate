'use client'
// Small shared UI pieces used across the app: a magnetic button, stickers, cards and loading skeletons.

import { motion, useMotionValue, useSpring } from 'framer-motion'
import type { ReactNode } from 'react'

/**
 * Brand button that gently follows the mouse pointer, then springs back when the pointer leaves.
 */
export function MagneticButton({
  children,
  className = '',
  type = 'button',
  disabled,
  onClick,
  'aria-label': ariaLabel,
}: {
  children: ReactNode
  className?: string
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  onClick?: React.MouseEventHandler<HTMLButtonElement>
  'aria-label'?: string
}) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  // Springs smooth out the movement so the button does not jump.
  const springX = useSpring(x, { stiffness: 250, damping: 18 })
  const springY = useSpring(y, { stiffness: 250, damping: 18 })
  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      style={{ x: springX, y: springY }}
      // Move the button a little toward the pointer, 12% of its distance from the center.
      onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        x.set((event.clientX - rect.left - rect.width / 2) * 0.12)
        y.set((event.clientY - rect.top - rect.height / 2) * 0.12)
      }}
      // Return to the resting position.
      onMouseLeave={() => {
        x.set(0)
        y.set(0)
      }}
      className={`border-2 border-[#111] bg-[#ff4d2e] px-5 py-3 font-mono text-[10px] font-bold uppercase text-white shadow-[5px_5px_0_#111] transition-shadow hover:shadow-[2px_2px_0_#111] ${className}`}
    >
      {children}
    </motion.button>
  )
}

/** Tilted label tag in lime, sky blue or tomato. */
export function Sticker({
  children,
  tone = 'lime',
  className = '',
}: {
  children: ReactNode
  tone?: 'lime' | 'sky' | 'tomato'
  className?: string
}) {
  const bg = tone === 'sky' ? 'bg-[#bfe3ff]' : tone === 'tomato' ? 'bg-[#ff4d2e] text-white' : 'bg-[#c8ff3d]'
  return (
    <span
      className={`inline-block rotate-[-2deg] border-2 border-[#111] px-3 py-2 font-mono text-[10px] font-bold uppercase shadow-[3px_3px_0_#111] ${bg} ${className}`}
    >
      {children}
    </span>
  )
}

/** Bordered card that lifts up a little on hover. */
export function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      whileHover={{ rotate: 0, y: -4 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className={`border-2 border-[#111] bg-white p-5 shadow-[6px_6px_0_#111] ${className}`}
    >
      {children}
    </motion.div>
  )
}

/** Grey placeholder shown while content is loading. A soft band of light sweeps across it. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer animate-pulse bg-[#111]/10 ${className}`} />
}

/** Small spinning ring for buttons that are waiting on the server. It takes the button's text color. */
export function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  )
}
