import type { QuizPracticeResult } from '~/types'

export default defineEventHandler(async (event) => {
  const lessonId = getRouterParam(event, 'lessonId')

  if (!lessonId) {
    throw createError({ statusCode: 400, statusMessage: 'Lesson id is required' })
  }

  const body = await readBody<{ answers?: Record<string, number> }>(event)

  return await backendRequest<QuizPracticeResult>(event, `/me/lessons/${encodeURIComponent(lessonId)}/quiz/practice/answers`, {
    method: 'POST',
    body: { answers: body?.answers },
    csrf: true,
    fallbackMessage: 'Unable to check your answers',
  })
})
