// The payment sandbox (backend PAYMENT_PROVIDER=sandbox): test payments that behave like a real provider

export type SandboxPaymentStatus = 'open' | 'pending' | 'paid' | 'declined' | 'expired' | 'refunded'
export type SandboxOutcome = 'paid' | 'declined' | 'pending' | 'expired'

export interface SandboxCheckout {
  id: string
  /** The ORD-, GRP- or SUB- number being paid */
  paymentNumber: string
  /** A course title, "Cart: 3 courses" or "Subscription: Pro" */
  description: string
  amount: number
  currency: string
  status: SandboxPaymentStatus
  expiresAt: string
  /** The app has the result (the order or subscription is updated) */
  webhookDelivered: boolean
  /** Where to send the buyer back to */
  returnPath: string
}

export interface SandboxWebhook {
  id: number
  paymentId: string
  paymentNumber: string
  outcome: 'paid' | 'failed'
  status: 'scheduled' | 'delivered' | 'failed'
  attempts: number
  responseStatus: number | null
  lastError: string | null
  deliverAt: string
  deliveredAt: string | null
  /** A deliberate repeat: "send twice", or an admin replay */
  duplicateOf: number | null
  createdAt: string
}

export interface SandboxWebhookPage {
  items: SandboxWebhook[]
  total: number
  page: number
  size: number
}
