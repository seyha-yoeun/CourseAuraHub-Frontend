import type { ChatInvite } from '~/types/chat'

export default defineEventHandler(async (event) => {
  return await backendRequest<ChatInvite[]>(event, '/me/chat/invites', {
    fallbackMessage: 'Unable to load invites',
  })
})
