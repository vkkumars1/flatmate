// Calls to the backend payment endpoints.
// The server creates Razorpay orders and checks payment signatures, so the secret key never reaches the browser.

import { api } from './api'

/**
 * What can be bought: VERIFIED = Swipe Pack (+40 swipes), BOOST = Unlimited swipes for 30 days,
 * BOOSTS_n = a pack of n boosts.
 */
export type Plan = 'VERIFIED' | 'BOOST' | 'BOOSTS_2' | 'BOOSTS_4' | 'BOOSTS_8'

/** What the server returns after a purchase: what was bought and the user's swipes and boosts right now. */
export type PurchaseResult = {
  ok: boolean
  bought: Plan
  plan: 'FREE' | 'VERIFIED' | 'BOOST'
  planExpiresAt: string | null
  // Swipes left now. null means unlimited.
  swipesLeft: number | null
  bonusSwipes: number
  // How many swipes this purchase added (Swipe Pack only).
  addedSwipes: number | null
  // Boosts left now, and how many this purchase added (boost packs only).
  boostsLeft: number
  addedBoosts: number | null
}

export type CreateOrderResponse = {
  orderId: string
  amount: number
  keyId: string
  mock?: boolean
  // "test" (no real money) or "live". Chosen by the server for this account.
  mode?: 'test' | 'live'
}

/** Asks the server to create a payment order for the chosen plan. */
export async function createOrder(plan: Plan) {
  return api<CreateOrderResponse>('/payments/order', {
    method: 'POST',
    body: JSON.stringify({ plan }),
  })
}

/** Sends the Razorpay result to the server so it can check the signature and turn on the plan. */
export async function verifyPayment(input: { orderId: string; paymentId: string; signature: string }) {
  return api<PurchaseResult>('/payments/verify', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/**
 * Confirms an order in mock mode, when the server has no Razorpay keys.
 * This lets the full buy flow work in a demo without real money.
 */
export async function mockConfirm(orderId: string) {
  return api<PurchaseResult>('/payments/mock-confirm', {
    method: 'POST',
    body: JSON.stringify({ orderId }),
  })
}
