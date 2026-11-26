import type { ChatMessage } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Conversation id is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatMessage>(event, `/me/chat/conversations/${encodeURIComponent(id)}/messages`, {
    method: 'POST',
    body,
    csrf: true,
    fallbackMessage: 'Unable to send the message',
  })
})
