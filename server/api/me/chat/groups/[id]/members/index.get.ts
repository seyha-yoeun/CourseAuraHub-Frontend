import type { ChatGroupMember } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Group id is required' })
  }

  return await backendRequest<ChatGroupMember[]>(event, `/me/chat/groups/${encodeURIComponent(id)}/members`, {
    fallbackMessage: 'Unable to load group members',
  })
})
