import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Message id is required' })
  }

  return await backendRequest<ChatConversation>(event, `/me/chat/messages/${encodeURIComponent(id)}/pin`, {
    method: 'DELETE',
    csrf: true,
    fallbackMessage: 'Unable to update pinned messages',
  })
})
