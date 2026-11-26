import type { ChatMessage } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Message id is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatMessage>(event, `/me/chat/messages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
    csrf: true,
    fallbackMessage: 'Unable to edit the message',
  })
})
