import type { ChatSettings } from '~/types/chat'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => undefined)

  return await backendRequest<ChatSettings>(event, '/me/chat/settings', {
    method: 'PUT',
    body,
    csrf: true,
    fallbackMessage: 'Unable to save chat settings',
  })
})
