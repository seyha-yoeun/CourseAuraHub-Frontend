import type { ChatInviteResult } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Group id is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<{ results: ChatInviteResult[] }>(event, `/me/chat/groups/${encodeURIComponent(id)}/invites`, {
    method: 'POST',
    body,
    csrf: true,
    fallbackMessage: 'Unable to send invites',
  })
})
