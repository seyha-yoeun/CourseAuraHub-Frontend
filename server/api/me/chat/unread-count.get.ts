import type { ChatUnreadCount } from '~/types/chat'

export default defineEventHandler(async (event) => {
  return await backendRequest<ChatUnreadCount>(event, '/me/chat/unread-count', {
    fallbackMessage: 'Unable to load unread messages',
  })
})
