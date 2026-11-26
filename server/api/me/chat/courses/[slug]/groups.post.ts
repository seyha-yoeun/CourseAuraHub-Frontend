import type { ChatGroupCreated } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Course slug is required' })
  }
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatGroupCreated>(event, `/me/chat/courses/${encodeURIComponent(slug)}/groups`, {
    method: 'POST',
    body,
    csrf: true,
    fallbackMessage: 'Unable to create the group',
  })
})
