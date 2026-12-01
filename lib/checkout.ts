// The buy-a-plan flow, plus the list of plans shown to users.
// It ties together the payment API and the Razorpay popup.

import { createOrder, verifyPayment, mockConfirm, type Plan, type PurchaseResult } from './payments-api'
import { openRazorpayCheckout } from './razorpay'

/**
 * The plans we sell. The pricing page and the out-of-swipes paywall both read from this list,
 * and the numbers match what the server gives (see PLAN_GRANTS in the backend).
 */
export const PLANS = [
  {
    id: 'FREE' as const,
    name: 'Free',
    price: '₹0',
    period: '',
    headline: '10 swipes a day',
    color: 'bg-[#f4efe6]',
    features: ['10 swipes every 24 hours', 'Compatibility score', 'Chat after matching'],
  },
  {
    id: 'VERIFIED' as const,
    name: 'Swipe Pack',
    price: '₹199',
    period: 'one time',
    headline: '+40 swipes',
    color: 'bg-[#bfe3ff]',
    features: ['40 extra swipes that never expire', 'Used after your free 10', 'Verified badge'],
  },
  {
    id: 'BOOST' as const,
    name: 'Unlimited',
    price: '₹299',
    period: '30 days',
    headline: 'Unlimited swipes',
    color: 'bg-[#c8ff3d]',
    features: ['Unlimited swipes for 30 days', 'Top of the discover stack', 'Verified badge'],
  },
]

/**
 * Test details for the Razorpay demo checkout (test mode only, no real money moves).
 * The card must be an Indian (domestic) test card: Razorpay accounts refuse international cards
 * unless they are switched on, and the common 4111 1111 1111 1111 counts as international.
 * Source: razorpay.com/docs/payments/payments/test-card-details
 */
export const TEST_PAYMENT = { card: '4100 2800 0000 1007', otp: '1234', upi: 'success@razorpay' }

/**
 * Buys a plan for the current user and returns what they have now.
 * In mock mode (no Razorpay keys on the server) the order is confirmed right away.
 * Otherwise it opens the Razorpay popup and the server checks the payment signature.
 * Rejects with a readable message if the payment is cancelled or fails.
 */
export async function buyPlan(
  plan: Plan,
  prefill?: { name?: string; email?: string },
): Promise<PurchaseResult> {
  const order = await createOrder(plan)
  if (order.mock || order.keyId === 'mock') return mockConfirm(order.orderId)
  // Wrap the popup callbacks in a promise so callers can simply await the purchase.
  return new Promise<PurchaseResult>((resolve, reject) => {
    void openRazorpayCheckout({
      orderId: order.orderId,
      amount: order.amount,
      keyId: order.keyId,
      plan,
      name: prefill?.name,
      email: prefill?.email,
      onSuccess: async (resp) => {
        try {
          resolve(await verifyPayment(resp))
        } catch (e) {
          reject(e instanceof Error ? e : new Error('We could not confirm the payment. Please try again.'))
        }
      },
      onFailure: (reason) => reject(new Error(reason ?? 'Payment cancelled')),
    }).catch(reject)
  })
}

/**
 * Boost packs. You get 2 free boosts every 24 hours; these add more. A boost puts you at the top of the other
 * person's deck and tells them live, and demo flatmates usually like back.
 */
export const BOOST_PACKS = [
  { id: 'BOOSTS_2' as const, boosts: 2, price: '₹49', note: 'A quick nudge' },
  { id: 'BOOSTS_4' as const, boosts: 4, price: '₹89', note: 'Most popular' },
  { id: 'BOOSTS_8' as const, boosts: 8, price: '₹149', note: 'Best value' },
]
