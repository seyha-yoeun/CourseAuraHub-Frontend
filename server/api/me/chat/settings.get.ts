import type { ChatSettings } from '~/types/chat'

export default defineEventHandler(async (event) => {
  return await backendRequest<ChatSettings>(event, '/me/chat/settings', {
    fallbackMessage: 'Unable to load chat settings',
  })
})
