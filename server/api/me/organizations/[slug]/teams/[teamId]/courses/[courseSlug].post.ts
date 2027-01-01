export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')
  const teamId = encodeURIComponent(getRouterParam(event, 'teamId') ?? '')
  const courseSlug = encodeURIComponent(getRouterParam(event, 'courseSlug') ?? '')
  const body = await readBody<{ dueAt?: string | null }>(event).catch(() => undefined)

  return await backendRequest<unknown>(event, `/me/organizations/${slug}/teams/${teamId}/courses/${courseSlug}`, {
    method: 'POST',
    body: { dueAt: body?.dueAt ?? null },
    csrf: true,
    fallbackMessage: 'Unable to assign the course to the team',
  })
})
