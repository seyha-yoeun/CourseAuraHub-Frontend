import type { LessonRatingSummary } from '~/types/lessonRating'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')

  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Course slug is required' })
  }

  return await backendRequest<LessonRatingSummary[]>(event, `/instructor/courses/${encodeURIComponent(slug)}/lesson-ratings`, {
    fallbackMessage: 'Unable to load lesson ratings',
  })
})
