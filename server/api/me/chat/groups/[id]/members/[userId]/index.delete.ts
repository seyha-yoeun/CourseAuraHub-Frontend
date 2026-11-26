export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const userId = getRouterParam(event, 'userId')
  if (!id || !userId) {
    throw createError({ statusCode: 400, statusMessage: 'Group id and User id are required' })
  }

  return await backendRequest<null>(event, `/me/chat/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    csrf: true,
    fallbackMessage: 'Unable to remove the member',
  })
})
