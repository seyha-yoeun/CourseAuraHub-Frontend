// The admin System status snapshot (GET /api/v1/admin/system-status)

export type SystemOverall = 'ok' | 'degraded' | 'down'
export type SystemComponentStatus = 'up' | 'degraded' | 'down' | 'disabled'
export type CircuitState = 'closed' | 'open' | 'half_open'

export interface SystemComponent {
  /** database, storage or mail */
  name: string
  status: SystemComponentStatus
  /** One plain sentence about it, in English */
  detail: string
  latencyMs: number | null
}

export interface SystemCircuit {
  /** storage, mail, code-runner, assistant, telegram, or web-push:{host} */
  name: string
  state: CircuitState
}

export interface SystemEmailOutbox {
  pending: number
  failed: number
  failedLastDay: number
  oldestPendingAt: string | null
}

export interface SystemJob {
  name: string
  lastStartedAt: string | null
  leaseEndsAt: string | null
}

export interface SystemStatus {
  overall: SystemOverall
  checkedAt: string
  components: SystemComponent[]
  circuits: SystemCircuit[]
  /** Null when the database is down */
  emailOutbox: SystemEmailOutbox | null
  jobs: SystemJob[]
}
