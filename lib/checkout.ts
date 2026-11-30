// The buy-a-plan flow, plus the list of plans shown to users.
// It ties together the payment API and the Razorpay popup.

import { createOrder, verifyPayment, mockConfirm, type Plan } from './payments-api'
import { openRazorpayCheckout } from './razorpay'

/** The plans we sell. The pricing page and the swipe-limit paywall both read from this list. */
export const PLANS = [
  {
    id: 'FREE' as const,
    name: 'Free',
    price: '₹0',
    color: 'bg-[#f4efe6]',
    features: ['10 swipes a day', 'Basic compatibility', 'Chat after matching'],
  },
  {
    id: 'VERIFIED' as const,
    name: 'Verified',
    price: '₹199',
    color: 'bg-[#bfe3ff]',
    features: ['Unlimited swipes', 'Verified badge', 'Advanced filters', 'Priority support'],
  },
  {
    id: 'BOOST' as const,
    name: 'Boost',
    price: '₹299',
    color: 'bg-[#c8ff3d]',
    features: [
      'Unlimited swipes',
      '30-minute visibility boost',
      'Top of discover stack',
      'Everything in Verified',
    ],
  },
]

/**
 * Buys a plan for the current user.
 * In mock mode (no Razorpay keys on the server) the order is confirmed right away.
 * Otherwise it opens the Razorpay popup and the server checks the payment signature.
 * The promise resolves once the plan is active, and rejects with a readable message if something fails.
 */
export async function buyPlan(plan: Plan): Promise<void> {
  const order = await createOrder(plan)
  if (order.mock || order.keyId === 'mock') {
    await mockConfirm(order.orderId)
    return
  }
  // Wrap the popup callbacks in a promise so callers can simply await the purchase.
  await new Promise<void>((resolve, reject) => {
    void openRazorpayCheckout({
      orderId: order.orderId,
      amount: order.amount,
      keyId: order.keyId,
      plan,
      onSuccess: async (resp) => {
        try {
          await verifyPayment(resp)
          resolve()
        } catch (e) {
          reject(e instanceof Error ? e : new Error('Verification failed'))
        }
      },
      onFailure: () => reject(new Error('Payment cancelled')),
    }).catch(reject)
  })
}
