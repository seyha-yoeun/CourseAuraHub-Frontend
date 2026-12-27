export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')

  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Course slug is required' })
  }

  const query = getQuery(event)
  return await backendRequest<{ recipients: number }>(event, `/instructor/courses/${encodeURIComponent(slug)}/announcements/audience`, {
    // queryString() drops 'all', which is a real audience here
    query: { type: queryString(query.type) ?? 'all', days: queryString(query.days), lessonId: queryString(query.lessonId) },
    fallbackMessage: 'Unable to count these learners',
  })
})
