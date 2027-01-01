export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')
  const teamId = queryString(getQuery(event).teamId)
  const query = teamId ? `?teamId=${encodeURIComponent(teamId)}` : ''

  return await proxyBackendFile(event, `/me/organizations/${slug}/exports/training.csv${query}`, 'Unable to download the report')
})
