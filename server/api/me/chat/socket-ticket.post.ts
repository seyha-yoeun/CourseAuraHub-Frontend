import type { ChatSocketTicket } from '~/types/chat'

export default defineEventHandler(async (event) => {
  return await backendRequest<ChatSocketTicket>(event, '/me/chat/socket-ticket', {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to connect to chat',
  })
})
