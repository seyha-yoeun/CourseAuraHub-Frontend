import type { ChatBlockedUser } from '~/types/chat'

export default defineEventHandler(async (event) => {
  return await backendRequest<ChatBlockedUser[]>(event, '/me/chat/blocks', {
    fallbackMessage: 'Unable to load blocked people',
  })
})
