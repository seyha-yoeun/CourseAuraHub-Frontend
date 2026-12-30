export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')

  return await backendRequest<unknown>(event, `/me/organizations/${slug}/analytics`, {
    fallbackMessage: 'Unable to load organization analytics',
  })
})
