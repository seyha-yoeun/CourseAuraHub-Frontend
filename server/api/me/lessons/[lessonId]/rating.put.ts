import type { LessonRating } from '~/types/lessonRating'

export default defineEventHandler(async (event) => {
  const lessonId = encodeURIComponent(getRouterParam(event, 'lessonId') ?? '')
  const body = await readBody<{ helpful?: unknown, reason?: unknown, comment?: unknown }>(event)

  return await backendRequest<LessonRating>(event, `/me/lessons/${lessonId}/rating`, {
    method: 'PUT',
    body: { helpful: body?.helpful, reason: body?.reason ?? null, comment: body?.comment ?? null },
    csrf: true,
    fallbackMessage: 'Unable to save your rating',
  })
})
