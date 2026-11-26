export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const inviteId = getRouterParam(event, 'inviteId')
  if (!id || !inviteId) {
    throw createError({ statusCode: 400, statusMessage: 'Group id and Invite id are required' })
  }

  return await backendRequest<null>(event, `/me/chat/groups/${encodeURIComponent(id)}/invites/${encodeURIComponent(inviteId)}`, {
    method: 'DELETE',
    csrf: true,
    fallbackMessage: 'Unable to revoke the invite',
  })
})
