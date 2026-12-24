export default defineEventHandler(async (event) => {
  const lessonId = encodeURIComponent(getRouterParam(event, 'lessonId') ?? '')

  return await backendRequest<null>(event, `/me/lessons/${lessonId}/rating`, {
    method: 'DELETE',
    csrf: true,
    fallbackMessage: 'Unable to remove your rating',
  })
})
