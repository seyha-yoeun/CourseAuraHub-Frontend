export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')
  const teamId = encodeURIComponent(getRouterParam(event, 'teamId') ?? '')

  return await backendRequest<unknown>(event, `/me/organizations/${slug}/teams/${teamId}`, {
    method: 'DELETE',
    csrf: true,
    fallbackMessage: 'Unable to delete the team',
  })
})
