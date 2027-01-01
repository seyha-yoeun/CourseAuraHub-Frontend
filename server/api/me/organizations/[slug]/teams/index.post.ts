export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')
  const body = await readBody<{ name?: unknown, memberIds?: unknown }>(event).catch(() => undefined)

  return await backendRequest<unknown>(event, `/me/organizations/${slug}/teams`, {
    method: 'POST',
    body: { name: body?.name, memberIds: body?.memberIds },
    csrf: true,
    fallbackMessage: 'Unable to save the team',
  })
})
