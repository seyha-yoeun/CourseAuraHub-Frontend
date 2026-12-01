import type { ChatReportContext } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Report id is required' })
  }

  return await backendRequest<ChatReportContext>(event, `/admin/chat/reports/${encodeURIComponent(id)}/context`, {
    fallbackMessage: 'Unable to load the reported conversation',
  })
})
