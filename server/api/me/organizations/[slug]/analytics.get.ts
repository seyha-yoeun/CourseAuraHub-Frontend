export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')
  const teamId = queryString(getQuery(event).teamId)

  return await backendRequest<unknown>(event, `/me/organizations/${slug}/analytics`, {
    query: { teamId },
    fallbackMessage: 'Unable to load organization analytics',
  })
})
