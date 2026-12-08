import type { SandboxWebhookPage } from '~/types/paymentSandbox'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)

  return await backendRequest<SandboxWebhookPage>(event, '/admin/payments/sandbox/webhooks', {
    query: {
      page: queryString(query.page),
      size: queryString(query.size),
    },
    fallbackMessage: 'Unable to load the sandbox webhooks',
  })
})
