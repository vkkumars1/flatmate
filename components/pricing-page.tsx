'use client'

// The pricing screen: plan cards, a feature comparison table, and a confirm dialog that opens Razorpay checkout.

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X } from 'lucide-react'
import { type Plan, type PurchaseResult } from '@/lib/payments-api'
import { useLivePayments } from '@/lib/use-payment-mode'
import { Spinner } from '@/components/ui/foundation'
import { buyPlan, PLANS, TEST_PAYMENT } from '@/lib/checkout'
import { PurchaseCelebration } from '@/components/purchase-celebration'

// Plan list shared with the paywall sheet.
const plans = PLANS

/** Pricing page with the three plans and a checkout confirm dialog. */
export function PricingPage() {
  // The plan id being confirmed. We use the id, never the display name, so renaming a plan can't change what is charged.
  const [modal, setModal] = useState<Plan | null>(null)
  const [purchase, setPurchase] = useState<PurchaseResult | null>(null)
  const [busy, setBusy] = useState(false)
  // Real payers see a short Razorpay note; test accounts see the demo payment details.
  const live = useLivePayments()
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const chosen = plans.find((plan) => plan.id === modal)

  // Starts checkout for the chosen plan. Ignores extra clicks while a checkout is already opening.
  async function handleConfirm(plan: Plan) {
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      setPurchase(await buyPlan(plan))
      setModal(null)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not start checkout'
      setError(/cancel/i.test(message) ? 'Payment cancelled. Nothing was charged.' : message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f4efe6] px-5 py-10 text-[#111]">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#ff4d2e]">FlatFit plans</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
          <h1 className="text-5xl font-black tracking-tight">
            Pick your <i className="font-serif font-normal">advantage.</i>
          </h1>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#111]/60">
            One-time payments · secured by Razorpay
          </p>
        </div>
        {/* Plan cards. The middle one is raised and marked Popular. */}
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {plans.map((plan, index) => (
            <article
              key={plan.name}
              className={`border-2 border-[#111] p-6 shadow-[6px_6px_0_#111] ${plan.color} ${index === 1 ? 'md:-translate-y-4' : ''}`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-3xl font-black">{plan.name}</h2>
                {index === 1 && (
                  <span className="border-2 border-[#111] bg-[#ff4d2e] px-2 py-1 font-mono text-[10px] uppercase text-white">
                    Popular
                  </span>
                )}
              </div>
              <p className="mt-6 font-display text-2xl font-extrabold tracking-[-.03em]">{plan.headline}</p>
              <p className="mt-2 text-5xl font-black">
                {plan.price}
                <span className="text-sm font-normal"> {index === 0 ? 'forever' : plan.period}</span>
              </p>
              <button
                onClick={() => (plan.id === 'FREE' ? router.push('/discover') : setModal(plan.id))}
                className="mt-8 w-full border-2 border-[#111] bg-[#111] px-4 py-3 font-mono text-xs uppercase text-white"
              >
                {plan.id === 'FREE' ? 'Start swiping' : 'Choose ' + plan.name}
              </button>
              <ul className="mt-8 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2 text-sm">
                    <Check size={17} />
                    {feature}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        {/* Feature comparison table. Yes and No cells show icons. */}
        <section className="mt-16 overflow-hidden border-2 border-[#111] shadow-[4px_4px_0_#111]">
          <h2 className="border-b-2 border-[#111] bg-[#111] p-4 font-mono text-xs uppercase text-[#f4efe6]">
            Feature comparison
          </h2>
          <div className="grid grid-cols-4 text-sm">
            {[
              ['', 'Free', 'Swipe Pack', 'Unlimited'],
              ['Swipes', '10 a day', '+40 swipes', 'Unlimited, 30 days'],
              ['Verified badge', 'No', 'Yes', 'Yes'],
              ['Top of discover stack', 'No', 'No', 'Yes'],
              ['Saved filters and live chat', 'Yes', 'Yes', 'Yes'],
            ].map((row) =>
              row.map((cell, i) => (
                <div
                  key={`${row[0]}-${i}`}
                  className={`border-b border-r border-[#111] p-3 md:p-4 ${i === 0 || row[0] === '' ? 'font-bold' : ''}`}
                >
                  {cell === 'Yes' ? (
                    <Check className="text-[#ff4d2e]" size={17} />
                  ) : cell === 'No' ? (
                    <X className="opacity-40" size={17} />
                  ) : (
                    cell
                  )}
                </div>
              )),
            )}
          </div>
        </section>
        {/* "Hurray, plan added" celebration. Continue takes the user to their deck. */}
        <PurchaseCelebration
          result={purchase}
          onContinue={() => {
            setPurchase(null)
            router.push('/discover')
          }}
        />
        {/* Confirm dialog before opening Razorpay */}
        {modal && (
          <div
            role="dialog"
            aria-modal="true"
            data-scroll-lock
            className="fixed inset-0 z-50 flex overflow-y-auto overscroll-contain bg-[#111]/60 p-5"
          >
            <div className="m-auto w-full max-w-md border-2 border-[#111] bg-[#f4efe6] p-6 text-[#111] shadow-[7px_7px_0_#111]">
              <p className="border-2 border-[#111] bg-[#ff4d2e] p-3 font-mono text-xs uppercase text-white">
                Secure Razorpay checkout · amount verified by the server
              </p>
              <h2 className="mt-6 text-3xl font-black">
                {chosen?.name}: {chosen?.headline}
              </h2>
              <p className="mt-2">
                You&apos;ll open Razorpay checkout for {chosen?.price}. Your swipes are added as soon as the
                payment succeeds.
              </p>
              {live ? (
                <p className="mt-3 text-xs text-[#111]/70">
                  Secure payment by Razorpay. Pay with UPI, cards or netbanking.
                </p>
              ) : (
                <p className="mt-3 text-xs text-[#111]/70">
                  Demo (test mode): UPI <span className="font-mono">{TEST_PAYMENT.upi}</span>, or Indian test
                  card <span className="font-mono">{TEST_PAYMENT.card}</span>, any future date, any CVV, OTP{' '}
                  <span className="font-mono">{TEST_PAYMENT.otp}</span>.
                </p>
              )}
              {error && (
                <p className="mt-3 border-2 border-[#111] bg-white p-2 font-mono text-xs text-[#ff4d2e]">
                  {error}
                </p>
              )}
              <div className="mt-8 flex gap-3">
                <button
                  disabled={busy}
                  onClick={() => handleConfirm(modal)}
                  className="flex flex-1 items-center justify-center gap-2 bg-[#111] px-4 py-3 font-mono text-xs uppercase text-white disabled:opacity-50"
                >
                  {busy && <Spinner className="size-3.5" />}
                  {busy ? 'Opening…' : 'Pay now'}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    setModal(null)
                    setError(null)
                  }}
                  className="border-2 border-[#111] px-4 py-3 font-mono text-xs uppercase disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
