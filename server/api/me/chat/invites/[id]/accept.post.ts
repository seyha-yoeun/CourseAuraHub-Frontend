import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Invite id is required' })
  }

  return await backendRequest<ChatConversation>(event, `/me/chat/invites/${encodeURIComponent(id)}/accept`, {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to accept the invite',
  })
})
