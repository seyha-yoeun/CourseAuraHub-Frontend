import type { VideoDropOff } from '~/types/analytics'

export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')
  const lessonId = encodeURIComponent(getRouterParam(event, 'lessonId') ?? '')

  return await backendRequest<VideoDropOff>(event, `/instructor/courses/${slug}/lessons/${lessonId}/drop-off`, {
    fallbackMessage: 'Unable to load where learners stop',
  })
})
