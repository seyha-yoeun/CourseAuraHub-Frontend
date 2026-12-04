import type { SystemStatus } from '~/types/systemStatus'

/** The admin System status snapshot: dependencies, circuit breakers, the email outbox and scheduled jobs. */
export function useSystemStatus() {
  const load = () => $fetch<SystemStatus>('/api/admin/system-status')
  return { load }
}
