import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  return await backendRequest<ChatConversation>(event, '/me/chat/conversations/support', {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to open support chat',
  })
})
