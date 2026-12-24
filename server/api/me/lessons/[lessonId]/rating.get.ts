import type { LessonRating } from '~/types/lessonRating'

export default defineEventHandler(async (event) => {
  const lessonId = encodeURIComponent(getRouterParam(event, 'lessonId') ?? '')

  return await backendRequest<LessonRating | null>(event, `/me/lessons/${lessonId}/rating`, {
    fallbackMessage: 'Unable to load your rating',
  })
})
