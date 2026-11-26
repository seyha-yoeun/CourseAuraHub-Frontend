import type { SupportPage } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)

  return await backendRequest<SupportPage>(event, '/admin/chat/support', {
    query: {
      status: queryString(query.status),
      page: queryString(query.page),
      size: queryString(query.size),
    },
    fallbackMessage: 'Unable to load support conversations',
  })
})
