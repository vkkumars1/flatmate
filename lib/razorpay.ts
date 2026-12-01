// Opens the Razorpay payment popup.
// The Razorpay script is loaded only when someone actually pays, so it does not slow down other pages.

// Tell TypeScript that the Razorpay script adds a Razorpay class to window.
declare global {
  interface Window {
    Razorpay?: new (opts: RazorpayOptions) => {
      open: () => void
      on: (event: 'payment.failed', cb: (resp: { error?: { description?: string } }) => void) => void
    }
  }
}

// The options we pass to Razorpay. Only the fields this app uses are listed.
type RazorpayOptions = {
  key: string
  order_id: string
  amount: number
  currency: string
  name: string
  description?: string
  prefill?: { name?: string; email?: string; contact?: string }
  theme?: { color?: string }
  handler?: (response: {
    razorpay_payment_id: string
    razorpay_order_id: string
    razorpay_signature: string
  }) => void
  modal?: { ondismiss?: () => void }
}

// The payment details we pass on to the server for checking.
export type CheckoutSuccess = {
  orderId: string
  paymentId: string
  signature: string
}

// Everything needed to open the popup, plus callbacks for success and cancel.
export type OpenCheckoutInput = {
  orderId: string
  amount: number
  keyId: string
  plan: 'VERIFIED' | 'BOOST' | 'BOOSTS_2' | 'BOOSTS_4' | 'BOOSTS_8'
  name?: string
  email?: string
  phone?: string
  onSuccess: (payload: CheckoutSuccess) => void
  // Called when the popup is closed or the payment fails. `reason` explains a failure.
  onFailure?: (reason?: string) => void
}

// Where the Razorpay script lives, and a shared promise so we only load it once.
const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'
let loader: Promise<void> | null = null

// Loads the Razorpay script and resolves when it is ready.
// If the script tag is already on the page we reuse it. On error we reset the promise so a later try can load it again.
function loadScript(): Promise<void> {
  if (loader) return loader
  loader = new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Razorpay checkout runs in the browser only'))
      return
    }
    if (window.Razorpay) {
      resolve()
      return
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CHECKOUT_SRC}"]`)
    const target = existing ?? document.createElement('script')
    if (!existing) {
      target.src = CHECKOUT_SRC
      target.async = true
      document.head.appendChild(target)
    }
    target.addEventListener('load', () => resolve(), { once: true })
    target.addEventListener(
      'error',
      () => {
        loader = null
        reject(new Error('Razorpay checkout script failed to load'))
      },
      { once: true },
    )
    if (existing && window.Razorpay) resolve()
  })
  return loader
}

/**
 * Loads Razorpay if needed and opens the payment popup.
 * On success it passes the order id, payment id and signature to onSuccess.
 * Closing the popup without paying calls onFailure (with the last failure reason, if an attempt failed).
 * A failed attempt alone does not call it, because the user can retry inside the popup.
 */
export async function openRazorpayCheckout(input: OpenCheckoutInput) {
  await loadScript()
  const Razorpay = window.Razorpay
  if (!Razorpay) throw new Error('Razorpay checkout unavailable')
  // The reason of the last failed attempt, if any. Passed on if the user then closes the window.
  let lastFailure: string | undefined
  const checkout = new Razorpay({
    key: input.keyId,
    order_id: input.orderId,
    amount: input.amount,
    currency: 'INR',
    name: 'FlatFit',
    description:
      input.plan === 'VERIFIED'
        ? 'Swipe Pack: +40 swipes'
        : input.plan === 'BOOST'
          ? 'Unlimited swipes for 30 days'
          : `Boost pack: +${input.plan.split('_')[1]} boosts`,
    prefill: {
      name: input.name,
      email: input.email,
      contact: input.phone,
    },
    theme: { color: '#ff4d2e' },
    handler: (resp) => {
      input.onSuccess({
        orderId: resp.razorpay_order_id,
        paymentId: resp.razorpay_payment_id,
        signature: resp.razorpay_signature,
      })
    },
    // Closing the window ends the purchase. If an attempt had failed before, pass its reason along.
    modal: { ondismiss: () => input.onFailure?.(lastFailure) },
  })
  // A declined card or failed UPI attempt does NOT end the purchase: Razorpay keeps its window open with a
  // retry screen, and a retry that succeeds still calls the handler above. So we only remember the reason.
  // (Ending the purchase here meant a successful retry was ignored and the swipes never showed up.)
  checkout.on('payment.failed', (resp) => {
    lastFailure = resp.error?.description ?? 'Payment failed'
  })
  checkout.open()
}
