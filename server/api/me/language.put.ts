import type { BackendUser } from '../../utils/apiClient'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ language?: unknown }>(event).catch(() => undefined)
  const language = body?.language

  if (language !== 'en' && language !== 'km') {
    throw createError({ statusCode: 400, statusMessage: 'Language must be en or km' })
  }

  const user = await backendRequest<BackendUser>(event, '/me/language', {
    method: 'PUT',
    body: { language },
    csrf: true,
    fallbackMessage: 'Unable to save your language',
  })

  return { language: user?.language ?? language }
})
