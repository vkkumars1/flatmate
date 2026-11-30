// Calls to the backend payment endpoints.
// The server creates Razorpay orders and checks payment signatures, so the secret key never reaches the browser.

import { api } from './api'

export type Plan = 'VERIFIED' | 'BOOST'

/** What the server returns after a purchase: the plan bought and the user's swipes right now. */
export type PurchaseResult = {
  ok: boolean
  bought: Plan
  plan: 'FREE' | Plan
  planExpiresAt: string | null
  // Swipes left now. null means unlimited.
  swipesLeft: number | null
  bonusSwipes: number
  // How many swipes this purchase added (Swipe Pack only).
  addedSwipes: number | null
}

export type CreateOrderResponse = {
  orderId: string
  amount: number
  keyId: string
  mock?: boolean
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
