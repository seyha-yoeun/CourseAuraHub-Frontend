import type { SystemStatus } from '~/types/systemStatus'

export default defineEventHandler(async (event) => {
  return await backendRequest<SystemStatus>(event, '/admin/system-status', {
    fallbackMessage: 'Unable to load the system status',
  })
})
