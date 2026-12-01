export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Conversation id is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<number>(event, `/me/chat/conversations/${encodeURIComponent(id)}/read`, {
    method: 'PUT',
    body,
    csrf: true,
    fallbackMessage: 'Unable to mark as read',
  })
})
