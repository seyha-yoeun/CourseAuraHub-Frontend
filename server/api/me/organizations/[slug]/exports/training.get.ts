export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')

  return await proxyBackendFile(event, `/me/organizations/${slug}/exports/training.csv`, 'Unable to download the report')
})
