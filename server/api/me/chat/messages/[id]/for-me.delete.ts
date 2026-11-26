export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Message id is required' })
  }

  return await backendRequest<null>(event, `/me/chat/messages/${encodeURIComponent(id)}/for-me`, {
    method: 'DELETE',
    csrf: true,
    fallbackMessage: 'Unable to delete the message',
  })
})
