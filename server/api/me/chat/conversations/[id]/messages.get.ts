import type { ChatMessagePage } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Conversation id is required' })
  }
  const query = getQuery(event)

  return await backendRequest<ChatMessagePage>(event, `/me/chat/conversations/${encodeURIComponent(id)}/messages`, {
    query: {
      before: queryString(query.before),
      after: queryString(query.after),
      limit: queryString(query.limit),
    },
    fallbackMessage: 'Unable to load messages',
  })
})
