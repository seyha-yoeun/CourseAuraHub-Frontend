export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Group id is required' })
  }

  return await backendRequest<null>(event, `/me/chat/groups/${encodeURIComponent(id)}/leave`, {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to leave the group',
  })
})
