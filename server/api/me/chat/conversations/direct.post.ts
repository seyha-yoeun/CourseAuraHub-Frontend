import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatConversation>(event, '/me/chat/conversations/direct', {
    method: 'POST',
    body,
    csrf: true,
    fallbackMessage: 'Unable to open the conversation',
  })
})
