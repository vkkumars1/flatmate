import { createOrder, verifyPayment, mockConfirm, type Plan } from './payments-api'
import { openRazorpayCheckout } from './razorpay'

/** Shared plan catalogue for the pricing page and the swipe-limit paywall. */
export const PLANS = [
  { id: 'FREE' as const, name: 'Free', price: '₹0', color: 'bg-[#f4efe6]', features: ['10 swipes a day', 'Basic compatibility', 'Chat after matching'] },
  { id: 'VERIFIED' as const, name: 'Verified', price: '₹199', color: 'bg-[#bfe3ff]', features: ['Unlimited swipes', 'Verified badge', 'Advanced filters', 'Priority support'] },
  { id: 'BOOST' as const, name: 'Boost', price: '₹299', color: 'bg-[#c8ff3d]', features: ['Unlimited swipes', '30-minute visibility boost', 'Top of discover stack', 'Everything in Verified'] },
]

/**
 * Buy a plan. Mock mode (no Razorpay keys on the server) confirms instantly; otherwise opens Razorpay
 * and verifies the signature server-side. Resolves when the plan is active, rejects with a readable message.
 */
export async function buyPlan(plan: Plan): Promise<void> {
  const order = await createOrder(plan)
  if (order.mock || order.keyId === 'mock') { await mockConfirm(order.orderId); return }
  await new Promise<void>((resolve, reject) => {
    void openRazorpayCheckout({
      orderId: order.orderId, amount: order.amount, keyId: order.keyId, plan,
      onSuccess: async (resp) => { try { await verifyPayment(resp); resolve() } catch (e) { reject(e instanceof Error ? e : new Error('Verification failed')) } },
      onFailure: () => reject(new Error('Payment cancelled')),
    }).catch(reject)
  })
}
