export default defineEventHandler(async (event) => {
  const userId = getRouterParam(event, 'userId')
  if (!userId) {
    throw createError({ statusCode: 400, statusMessage: 'User id is required' })
  }

  return await backendRequest<null>(event, `/me/chat/blocks/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    csrf: true,
    fallbackMessage: 'Unable to block',
  })
})
