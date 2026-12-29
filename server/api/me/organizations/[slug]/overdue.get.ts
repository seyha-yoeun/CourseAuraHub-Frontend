export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')

  return await backendRequest<unknown>(event, `/me/organizations/${slug}/overdue`, {
    fallbackMessage: 'Unable to load overdue training',
  })
})
