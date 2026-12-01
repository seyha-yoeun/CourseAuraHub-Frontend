import type { ChatSearchPage } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)

  return await backendRequest<ChatSearchPage>(event, '/me/chat/search', {
    query: {
      q: queryString(query.q),
      conversationId: queryString(query.conversationId),
      senderId: queryString(query.senderId),
      has: queryString(query.has),
      from: queryString(query.from),
      to: queryString(query.to),
      before: queryString(query.before),
      limit: queryString(query.limit),
    },
    fallbackMessage: 'Unable to search messages',
  })
})
