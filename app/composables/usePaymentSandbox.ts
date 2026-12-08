import type { SandboxCheckout, SandboxOutcome, SandboxWebhook, SandboxWebhookPage } from '~/types/paymentSandbox'

/** The payment sandbox: its hosted test payment page, and the admin log of the webhooks it sends. */
export function usePaymentSandbox() {
  const get = (id: string) => $fetch<SandboxCheckout>(`/api/payments/sandbox/${encodeURIComponent(id)}`)
  const complete = (id: string, outcome: SandboxOutcome, sendTwice = false) =>
    $fetch<SandboxCheckout>(`/api/payments/sandbox/${encodeURIComponent(id)}/complete`, { method: 'POST', body: { outcome, sendTwice } })
  const webhooks = (page: number, size: number) =>
    $fetch<SandboxWebhookPage>('/api/admin/payments/sandbox/webhooks', { query: { page, size } })
  const replay = (id: number) =>
    $fetch<SandboxWebhook>(`/api/admin/payments/sandbox/webhooks/${id}/replay`, { method: 'POST' })
  return { get, complete, webhooks, replay }
}
