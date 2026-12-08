import type { SandboxCheckout } from '~/types/paymentSandbox'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Payment id is required' })
  }
  const body = await readBody<{ outcome?: unknown, sendTwice?: unknown }>(event)

  return await backendRequest<SandboxCheckout>(event, `/payments/sandbox/${encodeURIComponent(id)}/complete`, {
    method: 'POST',
    body: { outcome: body?.outcome, sendTwice: body?.sendTwice === true },
    csrf: true,
    fallbackMessage: 'Unable to finish the test payment',
  })
})
