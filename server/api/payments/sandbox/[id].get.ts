import type { SandboxCheckout } from '~/types/paymentSandbox'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Payment id is required' })
  }

  return await backendRequest<SandboxCheckout>(event, `/payments/sandbox/${encodeURIComponent(id)}`, {
    fallbackMessage: 'Unable to load the test payment',
  })
})
