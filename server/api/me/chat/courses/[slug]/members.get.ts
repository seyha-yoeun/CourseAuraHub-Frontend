import type { ChatMemberPage } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Course slug is required' })
  }
  const query = getQuery(event)

  return await backendRequest<ChatMemberPage>(event, `/me/chat/courses/${encodeURIComponent(slug)}/members`, {
    query: {
      q: queryString(query.q),
      cursor: queryString(query.cursor),
      limit: queryString(query.limit),
    },
    fallbackMessage: 'Unable to load course members',
  })
})
