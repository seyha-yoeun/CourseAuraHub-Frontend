export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Invite id is required' })
  }

  return await backendRequest<null>(event, `/me/chat/invites/${encodeURIComponent(id)}/decline`, {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to decline the invite',
  })
})
