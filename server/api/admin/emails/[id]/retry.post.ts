import type { EmailOutboxEntry } from '~/types/emailOutbox'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Email id is required' })
  }

  return await backendRequest<EmailOutboxEntry>(event, `/admin/emails/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to send the email again',
  })
})
