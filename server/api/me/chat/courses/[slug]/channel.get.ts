import type { ChatConversation } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Course slug is required' })
  }

  return await backendRequest<ChatConversation>(event, `/me/chat/courses/${encodeURIComponent(slug)}/channel`, {
    fallbackMessage: 'Unable to open the course chat',
  })
})
