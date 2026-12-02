'use client'

// Sheet shown when the 2 free daily boosts are used up. Pick a pack of 2, 4 or 8 boosts and pay with the
// same Razorpay checkout as swipes. On success the page shows the "Hurray, boost added" celebration.

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, X, Zap } from 'lucide-react'
import { buyPlan, BOOST_PACKS, TEST_PAYMENT } from '@/lib/checkout'
import type { PurchaseResult } from '@/lib/payments-api'
import { useLivePayments } from '@/lib/use-payment-mode'
import { Spinner } from '@/components/ui/foundation'
import { useAuthStore } from '@/store/auth'
import { playPaywallSound } from '@/lib/sounds'
import { spring } from '@/lib/motion'

/** The boost pack sheet. `onBought` gets the purchase result so the page can celebrate it. */
export function BoostSheet({
  open,
  onClose,
  onBought,
  resetsAt,
}: {
  open: boolean
  onClose: () => void
  onBought: (result: PurchaseResult) => void
  resetsAt?: string
}) {
  const [selected, setSelected] = useState<(typeof BOOST_PACKS)[number]['id']>('BOOSTS_4')
  const [busy, setBusy] = useState(false)
  // Real payers see a short Razorpay note; test accounts see the demo payment details.
  const live = useLivePayments()
  const [error, setError] = useState('')
  const user = useAuthStore((s) => s.user)

  useEffect(() => {
    if (open) {
      playPaywallSound()
      setError('')
    }
  }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Opens checkout for the chosen pack. Closing the Razorpay window is not an error, so it gets a gentle note.
  async function buy() {
    setBusy(true)
    setError('')
    try {
      const result = await buyPlan(selected, {
        name: user?.name,
        email: (user as { email?: string } | null)?.email,
      })
      onBought(result)
      onClose()
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not start checkout'
      setError(/cancel/i.test(message) ? 'No worries, nothing was charged.' : message)
    } finally {
      setBusy(false)
    }
  }

  const hours = resetsAt ? Math.max(1, Math.ceil((new Date(resetsAt).getTime() - Date.now()) / 3_600_000)) : null
  const pack = BOOST_PACKS.find((p) => p.id === selected)!

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="boost-sheet"
          data-scroll-lock
          className="fixed inset-0 z-[90] flex items-end justify-center bg-[#111]/60 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="boost-title"
            onClick={(e) => e.stopPropagation()}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={spring.soft}
            className="sheet-scroll relative max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] border-2 border-[#111] bg-[#f4efe6] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-6px_0_#111] sm:rounded-[28px] sm:shadow-[8px_8px_0_#111]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 grid size-9 place-items-center rounded-full border-2 border-[#111] bg-white"
            >
              <X size={16} />
            </button>
            {/* Pulsing bolt */}
            <motion.div
              aria-hidden="true"
              animate={{ scale: [1, 1.12, 1], rotate: [0, -6, 6, 0] }}
              transition={{ duration: 1.6, repeat: Infinity }}
              className="mx-auto grid size-16 place-items-center rounded-2xl border-2 border-[#111] bg-[#f8d765] shadow-[4px_4px_0_#111]"
            >
              <Zap size={30} fill="#111" />
            </motion.div>
            <h2 id="boost-title" className="mt-4 text-center font-display text-3xl font-extrabold tracking-[-.05em]">
              Out of boosts
            </h2>
            <p className="mt-1 text-center text-sm text-[#111]/65">
              You get 2 free boosts a day{hours ? `. Next free one in about ${hours}h` : ''}. A boost puts you at the
              top of their deck and pings them live.
            </p>

            {/* The three packs */}
            <div className="mt-5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Boost packs">
              {BOOST_PACKS.map((p) => {
                const on = p.id === selected
                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setSelected(p.id)}
                    whileTap={{ scale: 0.95 }}
                    animate={{ y: on ? -4 : 0 }}
                    transition={spring.snappy}
                    className={`relative rounded-2xl border-2 border-[#111] p-3 text-center ${on ? 'bg-[#f8d765] shadow-[4px_4px_0_#111]' : 'bg-white'}`}
                  >
                    {on && (
                      <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full border-2 border-[#111] bg-[#c8ff3d]">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                    <span className="block font-display text-3xl font-extrabold">+{p.boosts}</span>
                    <span className="block font-mono text-[9px] font-bold uppercase">boosts</span>
                    <span className="mt-2 block font-bold">{p.price}</span>
                    <span className="block text-[10px] text-[#111]/55">{p.note}</span>
                  </motion.button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => void buy()}
              disabled={busy}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#111] bg-[#ff4d2e] py-4 font-bold text-white shadow-[4px_4px_0_#111] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
            >
              {busy && <Spinner />}
              {busy ? 'Opening checkout…' : `Pay ${pack.price} for +${pack.boosts} boosts`}
            </button>
            {error && (
              <p role="alert" className="mt-3 text-center text-sm text-[#a32f1d]">
                {error}
              </p>
            )}
            <p className="mt-3 text-center font-mono text-[9px] uppercase leading-relaxed tracking-wider text-[#111]/50">
              {live
                ? 'Secure payment by Razorpay · UPI, cards, netbanking'
                : `Test mode · UPI ${TEST_PAYMENT.upi} · card ${TEST_PAYMENT.card}`}
            </p>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
