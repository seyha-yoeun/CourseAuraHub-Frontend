export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Group id is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<null>(event, `/me/chat/groups/${encodeURIComponent(id)}/transfer`, {
    method: 'POST',
    body,
    csrf: true,
    fallbackMessage: 'Unable to transfer ownership',
  })
})
