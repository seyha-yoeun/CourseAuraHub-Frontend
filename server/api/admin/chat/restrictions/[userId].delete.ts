export default defineEventHandler(async (event) => {
  const userId = getRouterParam(event, 'userId')
  if (!userId) {
    throw createError({ statusCode: 400, statusMessage: 'User id is required' })
  }

  return await backendRequest<null>(event, `/admin/chat/restrictions/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    csrf: true,
    fallbackMessage: 'Unable to lift the restriction',
  })
})
