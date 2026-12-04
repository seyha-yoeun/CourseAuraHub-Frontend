import type { EmailOutboxPage } from '~/types/emailOutbox'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)

  return await backendRequest<EmailOutboxPage>(event, '/admin/emails', {
    query: {
      status: queryString(query.status),
      page: queryString(query.page),
      size: queryString(query.size),
    },
    fallbackMessage: 'Unable to load emails',
  })
})
