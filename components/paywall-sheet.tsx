'use client'

// Upgrade sheet shown when a user runs out of swipes.
// It lets them pick a Swipe Pack (+40 swipes) or Unlimited (30 days) and opens Razorpay checkout.
// After a successful payment it hands the result to the page, which shows the celebration and keeps swiping.

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Flame, Heart, Sparkles, X } from 'lucide-react'
import { buyPlan, PLANS, TEST_PAYMENT } from '@/lib/checkout'
import type { PurchaseResult } from '@/lib/payments-api'
import { useLivePayments } from '@/lib/use-payment-mode'
import { useAuthStore } from '@/store/auth'
import { playPaywallSound } from '@/lib/sounds'
import { SheetHandle, useSheetDrag } from '@/components/ui/motion-kit'
import { Spinner } from '@/components/ui/foundation'

/**
 * Paywall in the style of a dating app: a bottom sheet that springs up when the free daily swipes run out.
 * It is built mobile first (full width, safe-area padding). On desktop it floats as a centered card.
 */
export function PaywallSheet({
  open,
  onClose,
  onUpgraded,
  resetsAt,
}: {
  open: boolean
  onClose: () => void
  onUpgraded: (result: PurchaseResult) => void
  resetsAt?: string
}) {
  const [selected, setSelected] = useState<'VERIFIED' | 'BOOST'>('VERIFIED')
  const [busy, setBusy] = useState(false)
  const { sheetProps, onHandleDown } = useSheetDrag(onClose, 120)
  // Real payers see a short Razorpay note; test accounts see the demo payment details.
  const live = useLivePayments()
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const user = useAuthStore((state) => state.user)

  // Each time the sheet opens, play its sound and reset any old state.
  useEffect(() => {
    if (open) {
      playPaywallSound()
      setError('')
      setNote('')
    }
  }, [open])
  // Close the sheet with the Escape key while it is open.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Opens checkout for the chosen plan. On success the page shows the celebration, so we just close.
  // Closing the Razorpay window is not an error, so it gets a gentle note instead of red text.
  async function upgrade() {
    setBusy(true)
    setError('')
    setNote('')
    try {
      const result = await buyPlan(selected, {
        name: user?.name,
        email: (user as { email?: string } | null)?.email,
      })
      onUpgraded(result)
      onClose()
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not start checkout'
      if (/cancel/i.test(message))
        setNote('No worries, nothing was charged. Pick a plan whenever you are ready.')
      else setError(message)
    } finally {
      setBusy(false)
    }
  }

  // Only paid plans are offered here.
  const paid = PLANS.filter((plan) => plan.id !== 'FREE')
  // Rough hours until the next free swipe, rounded up and never below 1.
  const hoursLeft = resetsAt
    ? Math.max(1, Math.ceil((new Date(resetsAt).getTime() - Date.now()) / 3_600_000))
    : null

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Dark background. Clicking it closes the sheet. */}
          <motion.div
            key="scrim"
            data-scroll-lock
            className="fixed inset-0 z-[80] bg-[#111]/55 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          {/* The sheet itself. It scrolls when taller than the screen; dragging the handle down closes it. */}
          <motion.section
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="paywall-title"
            className="sheet-scroll fixed inset-x-0 bottom-0 z-[81] mx-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[28px] border-2 border-b-0 border-[#111] bg-[#f4efe6] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_0_#111] md:bottom-8 md:rounded-[28px] md:border-b-2 md:shadow-[10px_10px_0_#111]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            {...sheetProps}
          >
            {/* Drag handle (drag it down to close) and close button. The rest of the sheet scrolls with a finger. */}
            <SheetHandle onHandleDown={onHandleDown} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 grid size-9 place-items-center rounded-full border-2 border-[#111] bg-white"
            >
              <X size={16} />
            </button>

            {/* Pulsing heart icon */}
            <div className="relative mx-auto mb-4 grid size-20 place-items-center">
              <motion.span
                className="absolute inset-0 rounded-full bg-[#ff4d2e]/20"
                animate={{ scale: [1, 1.25, 1] }}
                transition={{ repeat: Infinity, duration: 1.8 }}
              />
              <span className="relative grid size-16 place-items-center rounded-full border-2 border-[#111] bg-[#ff4d2e] text-white shadow-[3px_3px_0_#111]">
                <Heart fill="currentColor" size={28} />
              </span>
              <motion.span
                className="absolute -right-1 top-0 text-[#111]"
                animate={{ rotate: [0, 18, 0] }}
                transition={{ repeat: Infinity, duration: 2.2 }}
              >
                <Sparkles size={18} />
              </motion.span>
            </div>

            {/* Title and message with the reset time */}
            <p className="text-center font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e]">
              Out of swipes
            </p>
            <h2
              id="paywall-title"
              className="mt-2 text-center font-display text-4xl font-extrabold leading-[.95] tracking-[-.06em]"
            >
              Your next flatmate
              <br />
              could be one swipe away.
            </h2>
            <p className="mx-auto mt-3 max-w-sm text-center text-sm text-[#111]/70">
              Free plan gets 10 swipes every 24 hours
              {hoursLeft ? `, your next one unlocks in about ${hoursLeft}h` : ''}. Pick a plan and keep
              swiping right now.
            </p>

            {/* Plan options. The selected one is filled with its color. */}
            <div className="mt-6 grid gap-3">
              {paid.map((plan) => {
                const active = selected === plan.id
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelected(plan.id as 'VERIFIED' | 'BOOST')}
                    aria-pressed={active}
                    className={`relative flex items-start gap-4 rounded-2xl border-2 border-[#111] p-4 text-left transition ${active ? `${plan.color} shadow-[4px_4px_0_#111] -translate-y-0.5` : 'bg-white'}`}
                  >
                    {plan.id === 'BOOST' && (
                      <span className="absolute -top-3 right-4 flex items-center gap-1 rounded-full border-2 border-[#111] bg-[#ff4d2e] px-2 py-0.5 font-mono text-[9px] font-black uppercase text-white">
                        <Flame size={11} /> Most popular
                      </span>
                    )}
                    <span
                      className={`mt-1 grid size-6 shrink-0 place-items-center rounded-full border-2 border-[#111] ${active ? 'bg-[#111] text-white' : 'bg-white'}`}
                    >
                      {active && <Check size={14} strokeWidth={3} />}
                    </span>
                    <span className="flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span>
                          <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#111]/60">
                            {plan.name}
                          </span>
                          <span className="block font-display text-2xl font-extrabold leading-tight tracking-[-.03em]">
                            {plan.headline}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="block font-display text-2xl font-extrabold">{plan.price}</span>
                          <span className="block font-mono text-[10px] font-bold text-[#111]/60">
                            {plan.period}
                          </span>
                        </span>
                      </span>
                      <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                        {plan.features.slice(0, 3).map((feature) => (
                          <span key={feature} className="flex items-center gap-1 text-xs">
                            <Check size={12} className="text-[#2f8a47]" />
                            {feature}
                          </span>
                        ))}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Test accounts see the demo payment details; real payers see a short note instead */}
            {live ? (
              <p className="mt-4 text-center text-xs text-[#111]/60">
                Secure payment by Razorpay. Pay with UPI, cards or netbanking.
              </p>
            ) : (
              <div className="mt-4 rounded-2xl border-2 border-dashed border-[#111]/30 bg-white/60 px-4 py-3 text-xs leading-relaxed text-[#111]/70">
                <b className="font-mono text-[10px] uppercase tracking-wider text-[#111]">
                  Demo payment (test mode)
                </b>
                <br />
                Easiest: UPI <span className="font-mono text-[#111]">{TEST_PAYMENT.upi}</span>. Or Indian test
                card <span className="font-mono text-[#111]">{TEST_PAYMENT.card}</span>, any future date, any
                CVV, OTP <span className="font-mono text-[#111]">{TEST_PAYMENT.otp}</span>.
              </div>
            )}

            {/* Checkout error or a gentle note, then the main buy button and a dismiss link */}
            {note && <p className="mt-3 text-center text-sm text-[#111]/70">{note}</p>}
            {error && (
              <p role="alert" className="mt-3 text-center text-sm font-medium text-[#d92d20]">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={() => void upgrade()}
              disabled={busy}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#111] bg-[#ff4d2e] py-4 font-bold text-white shadow-[4px_4px_0_#111] transition active:translate-x-1 active:translate-y-1 active:shadow-none disabled:opacity-70"
            >
              {busy && <Spinner />}
              {busy
                ? 'Waiting for payment…'
                : selected === 'BOOST'
                  ? 'Pay ₹299 for Unlimited'
                  : 'Pay ₹199 for +40 swipes'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="mt-3 w-full py-2 text-center font-mono text-[10px] font-bold uppercase tracking-wider text-[#111]/55"
            >
              Maybe later
            </button>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  )
}
