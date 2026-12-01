import type { ChatMessage } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Message id is required' })
  }

  return await backendRequest<ChatMessage>(event, `/me/chat/messages/${encodeURIComponent(id)}/answer`, {
    method: 'PUT',
    csrf: true,
    fallbackMessage: 'Unable to update the answer',
  })
})
