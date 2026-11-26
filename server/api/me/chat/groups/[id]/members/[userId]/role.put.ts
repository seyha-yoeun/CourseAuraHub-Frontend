import type { ChatGroupMember } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const userId = getRouterParam(event, 'userId')
  if (!id || !userId) {
    throw createError({ statusCode: 400, statusMessage: 'Group id and User id are required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatGroupMember>(event, `/me/chat/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}/role`, {
    method: 'PUT',
    body,
    csrf: true,
    fallbackMessage: 'Unable to change the role',
  })
})
