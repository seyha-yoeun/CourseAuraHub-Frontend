import type { Announcement } from '~/types/announcement'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  const id = getRouterParam(event, 'id')

  if (!slug || !id) {
    throw createError({ statusCode: 400, statusMessage: 'Course slug and announcement id are required' })
  }

  return await backendRequest<Announcement>(event, `/instructor/courses/${encodeURIComponent(slug)}/announcements/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to send this announcement',
  })
})
