'use client'

/** What the server hands over to open Razorpay's payment window. */
export type RazorpayCheckout = {
  keyId: string
  orderId: string
  amount: number
  currency: string
  name: string
  description: string
  prefill: { name: string; email: string }
}

export type RazorpayReply = {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

type RazorpayInstance = {
  open: () => void
  on: (event: string, fn: () => void) => void
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance
  }
}

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js'
let loading: Promise<void> | null = null

function loadScript() {
  if (window.Razorpay) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loading = null
      reject(
        new Error(
          'The payment window did not load. Check your connection and try again.'
        )
      )
    }
    document.body.appendChild(script)
  })
  return loading
}

/**
 * Opens Razorpay's window (UPI, cards, netbanking, wallets). Resolves with
 * the signed reply once the driver pays, or null if they close it.
 */
export async function payWithRazorpay(
  checkout: RazorpayCheckout,
  color: string
): Promise<RazorpayReply | null> {
  await loadScript()
  return new Promise(resolve => {
    const instance = new window.Razorpay!({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      image: `${window.location.origin}/pitstop/icon-192.png`,
      prefill: checkout.prefill,
      theme: { color },
      handler: (reply: RazorpayReply) => resolve(reply),
      modal: { ondismiss: () => resolve(null), confirm_close: true }
    })
    instance.open()
  })
}
