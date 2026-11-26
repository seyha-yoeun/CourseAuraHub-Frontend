import type { ChatConversationPage } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)

  return await backendRequest<ChatConversationPage>(event, '/me/chat/conversations', {
    query: {
      cursor: queryString(query.cursor),
      limit: queryString(query.limit),
      hidden: queryString(query.hidden),
    },
    fallbackMessage: 'Unable to load conversations',
  })
})
