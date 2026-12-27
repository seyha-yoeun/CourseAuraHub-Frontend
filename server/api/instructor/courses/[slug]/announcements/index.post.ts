import type { Announcement } from '~/types/announcement'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')

  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Course slug is required' })
  }

  const body = await readBody<{ title?: unknown, body?: unknown, draft?: unknown, publishAt?: unknown, audience?: unknown }>(event)

  return await backendRequest<Announcement>(event, `/instructor/courses/${encodeURIComponent(slug)}/announcements`, {
    method: 'POST',
    body: { title: body?.title, body: body?.body, draft: body?.draft, publishAt: body?.publishAt, audience: body?.audience },
    csrf: true,
    fallbackMessage: 'Unable to save this announcement',
  })
})
