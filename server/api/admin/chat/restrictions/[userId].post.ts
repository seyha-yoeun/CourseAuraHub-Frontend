import type { ChatRestriction } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const userId = getRouterParam(event, 'userId')
  if (!userId) {
    throw createError({ statusCode: 400, statusMessage: 'User id is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatRestriction>(event, `/admin/chat/restrictions/${encodeURIComponent(userId)}`, {
    method: 'POST',
    body,
    csrf: true,
    fallbackMessage: 'Unable to restrict chat',
  })
})
