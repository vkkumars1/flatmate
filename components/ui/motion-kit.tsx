'use client'
// Small animated building blocks shared across screens:
// a particle burst for big moments, a confirmation sheet for risky actions, and bouncing typing dots.

import { useEffect, useMemo } from 'react'
import { AnimatePresence, motion, useDragControls, useReducedMotion, type PanInfo } from 'framer-motion'
import { spring, haptic } from '@/lib/motion'
import { Spinner } from '@/components/ui/foundation'

/**
 * A one-shot burst of shapes flying out from the center of its parent.
 * Put it inside a `relative` container. Change `burstKey` to fire it again.
 */
export function Burst({
  burstKey,
  count = 18,
  colors = ['#ff4d2e', '#c8ff3d', '#bfe3ff', '#f8d765', '#e5d4ff'],
  spread = 160,
  shapes = 'mixed',
}: {
  burstKey: string | number
  count?: number
  colors?: string[]
  spread?: number
  shapes?: 'mixed' | 'hearts'
}) {
  const reduce = useReducedMotion()
  // Work out each piece's direction and look once per burst, so re-renders don't move them.
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.2
        const distance = spread * (0.6 + ((i * 37) % 40) / 100)
        return {
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance,
          color: colors[i % colors.length]!,
          size: 6 + (i % 4) * 3,
          spin: (i % 2 ? 1 : -1) * (180 + i * 20),
          heart: shapes === 'hearts' || (shapes === 'mixed' && i % 5 === 0),
        }
      }),
    // burstKey is in the list on purpose: a new key gives a fresh burst.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burstKey, count, spread, shapes],
  )
  if (reduce) return null
  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center overflow-visible"
    >
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          className="absolute"
          style={{
            width: p.size,
            height: p.size,
            color: p.color,
            background: p.heart ? 'transparent' : p.color,
            borderRadius: i % 3 === 0 ? 999 : 3,
            fontSize: p.size * 2,
          }}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y, scale: [0, 1.2, 1], opacity: [1, 1, 0], rotate: p.spin }}
          transition={{ duration: 0.9 + (i % 4) * 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          {p.heart ? '♥' : null}
        </motion.span>
      ))}
    </div>
  )
}

/**
 * Drag-down-to-close for a bottom sheet. The drag starts only from the grab handle at the top, never from
 * the content, so on a phone a finger anywhere else scrolls the sheet like a normal page.
 * Spread sheetProps on the sheet and pass onHandleDown to <SheetHandle>.
 */
export function useSheetDrag(onClose: () => void, distance = 110) {
  const controls = useDragControls()
  return {
    sheetProps: {
      drag: 'y' as const,
      dragListener: false,
      dragControls: controls,
      dragConstraints: { top: 0, bottom: 0 },
      dragElastic: { top: 0, bottom: 0.6 },
      onDragEnd: (_: unknown, info: PanInfo) => {
        if (info.offset.y > distance || info.velocity.y > 700) onClose()
      },
    },
    onHandleDown: (event: React.PointerEvent) => controls.start(event),
  }
}

/** The grab bar at the top of a bottom sheet. A wide, tall touch area so it is easy to catch with a thumb. */
export function SheetHandle({ onHandleDown }: { onHandleDown: (event: React.PointerEvent) => void }) {
  return (
    <div
      aria-hidden="true"
      onPointerDown={onHandleDown}
      className="-mx-5 -mt-3 mb-3 flex h-8 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
    >
      <span className="h-1.5 w-12 rounded-full bg-[#111]/25" />
    </div>
  )
}

/**
 * A bottom sheet that asks "are you sure?" before a risky action (like blocking someone).
 * It springs up, can be dragged down to cancel, and gives a small buzz on confirm.
 */
export function ConfirmSheet({
  open,
  title,
  body,
  confirmLabel,
  busyLabel,
  busy,
  tone = 'danger',
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  busyLabel?: string
  busy?: boolean
  tone?: 'danger' | 'primary'
  onConfirm: () => void
  onCancel: () => void
}) {
  const { sheetProps, onHandleDown } = useSheetDrag(onCancel, 100)
  // Escape closes the sheet, like any dialog.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="scrim"
            data-scroll-lock
            className="fixed inset-0 z-[85] bg-[#111]/55 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
          />
          <motion.section
            key="sheet"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="sheet-scroll fixed inset-x-0 bottom-0 z-[86] mx-auto max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] border-2 border-b-0 border-[#111] bg-[#f4efe6] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_0_#111] md:bottom-8 md:rounded-[28px] md:border-b-2 md:shadow-[10px_10px_0_#111]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={spring.sheet}
            {...sheetProps}
          >
            <SheetHandle onHandleDown={onHandleDown} />
            <motion.h2
              id="confirm-title"
              className="font-display text-3xl font-extrabold leading-tight tracking-[-.05em]"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring.soft, delay: 0.05 }}
            >
              {title}
            </motion.h2>
            <motion.p
              className="mt-2 text-sm leading-relaxed text-[#111]/70"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring.soft, delay: 0.1 }}
            >
              {body}
            </motion.p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <motion.button
                type="button"
                onClick={onCancel}
                whileTap={{ scale: 0.95 }}
                className="rounded-full border-2 border-[#111] bg-white py-3.5 font-bold"
              >
                Cancel
              </motion.button>
              <motion.button
                type="button"
                disabled={busy}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  haptic([10, 40, 10])
                  onConfirm()
                }}
                className={`flex items-center justify-center gap-2 rounded-full border-2 border-[#111] py-3.5 font-bold text-white shadow-[3px_3px_0_#111] disabled:opacity-60 ${tone === 'danger' ? 'bg-[#111]' : 'bg-[#ff4d2e]'}`}
              >
                {busy && <Spinner />}
                {busy ? (busyLabel ?? 'Working…') : confirmLabel}
              </motion.button>
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  )
}

/** Three dots that bounce one after another, like a phone keyboard "typing" bubble. */
export function TypingDots({ label }: { label: string }) {
  return (
    <motion.div
      className="flex items-center gap-2"
      initial={{ opacity: 0, y: 8, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={spring.snappy}
      aria-live="polite"
    >
      <span className="flex items-center gap-1 rounded-2xl rounded-bl-md border-2 border-[#111] bg-[#f4efe6] px-3.5 py-3">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="block size-1.5 rounded-full bg-[#111]"
            animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }}
          />
        ))}
      </span>
      <span className="sr-only">{label}</span>
    </motion.div>
  )
}
