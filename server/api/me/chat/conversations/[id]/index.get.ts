import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Conversation id is required' })
  }

  return await backendRequest<ChatConversation>(event, `/me/chat/conversations/${encodeURIComponent(id)}`, {
    fallbackMessage: 'Unable to load the conversation',
  })
})
