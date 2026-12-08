import type { SandboxWebhook } from '~/types/paymentSandbox'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Webhook id is required' })
  }

  return await backendRequest<SandboxWebhook>(event, `/admin/payments/sandbox/webhooks/${encodeURIComponent(id)}/replay`, {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to send the webhook again',
  })
})
