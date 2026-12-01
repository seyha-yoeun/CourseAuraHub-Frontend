import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Conversation id is required' })
  }

  return await backendRequest<ChatConversation>(event, `/admin/chat/support/${encodeURIComponent(id)}/close`, {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to close the conversation',
  })
})
