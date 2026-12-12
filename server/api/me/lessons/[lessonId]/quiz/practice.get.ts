import type { QuizPracticeRound } from '~/types'

export default defineEventHandler(async (event) => {
  const lessonId = getRouterParam(event, 'lessonId')

  if (!lessonId) {
    throw createError({ statusCode: 400, statusMessage: 'Lesson id is required' })
  }

  const query = getQuery(event)

  return await backendRequest<QuizPracticeRound>(event, `/me/lessons/${encodeURIComponent(lessonId)}/quiz/practice`, {
    query: {
      count: queryString(query.count),
    },
    fallbackMessage: 'Unable to start a practice round',
  })
})
