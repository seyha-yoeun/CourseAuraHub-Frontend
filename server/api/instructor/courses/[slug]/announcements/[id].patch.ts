import type { Announcement } from '~/types/announcement'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  const id = getRouterParam(event, 'id')

  if (!slug || !id) {
    throw createError({ statusCode: 400, statusMessage: 'Course slug and announcement id are required' })
  }

  const body = await readBody<{ title?: unknown, body?: unknown, draft?: unknown, publishAt?: unknown, audience?: unknown }>(event)

  return await backendRequest<Announcement>(event, `/instructor/courses/${encodeURIComponent(slug)}/announcements/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { title: body?.title, body: body?.body, draft: body?.draft, publishAt: body?.publishAt, audience: body?.audience },
    csrf: true,
    fallbackMessage: 'Unable to save this announcement',
  })
})
