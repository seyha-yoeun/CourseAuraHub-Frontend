import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Conversation id is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatConversation>(event, `/me/chat/conversations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
    csrf: true,
    fallbackMessage: 'Unable to update the conversation',
  })
})
