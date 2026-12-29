export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')
  const courseSlug = encodeURIComponent(getRouterParam(event, 'courseSlug') ?? '')
  const userId = encodeURIComponent(getRouterParam(event, 'userId') ?? '')
  const body = await readBody<{ dueAt?: string | null }>(event).catch(() => undefined)

  return await backendRequest<unknown>(event, `/me/organizations/${slug}/seats/${courseSlug}/assignments/${userId}/deadline`, {
    method: 'PUT',
    body: { dueAt: body?.dueAt ?? null },
    csrf: true,
    fallbackMessage: 'Unable to save the deadline',
  })
})
