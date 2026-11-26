import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Group id is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatConversation>(event, `/me/chat/groups/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
    csrf: true,
    fallbackMessage: 'Unable to update the group',
  })
})
