import { toApiError } from '~/utils/apiError'

interface PendingKey {
  key: string
  body: string
  createdAt: number
}

// One key per action (method + URL) and request body, kept outside components: a double-click, a retry after a
// network error, or the same dialog opened again sends the same key, so the backend runs the action only once
const keys = new Map<string, PendingKey>()
// An identical action later than this counts as a new one (the backend remembers keys for a day)
const KEY_LIFETIME_MS = 20 * 60 * 1000

function newKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16)
    return (char === 'x' ? random : (random % 4) + 8).toString(16)
  })
}

function forget(action: string, key: string) {
  if (keys.get(action)?.key === key) keys.delete(action)
}

/**
 * Idempotency keys for money actions. The backend returns the first response again for a repeated key with the same
 * body, answers 409 while the first request is still running, and 422 if a key comes back with a different body.
 */
export function useIdempotencyKey() {
  /**
   * Runs `call` with an Idempotency-Key header. The key is reused while the same action is retried with the same
   * body; it is renewed once the action succeeds, is refused outright (a 4xx other than 409), or the body changes.
   * Network errors, 5xx and 409 keep it: the first request may have gone through, or may still be running.
   */
  async function withKey<T>(action: string, body: unknown, call: (headers: Record<string, string>) => Promise<T>) {
    const serialized = JSON.stringify(body ?? null)
    const now = Date.now()
    let entry = keys.get(action)
    if (!entry || entry.body !== serialized || now - entry.createdAt > KEY_LIFETIME_MS) {
      entry = { key: newKey(), body: serialized, createdAt: now }
      keys.set(action, entry)
    }
    const { key } = entry
    try {
      const result = await call({ 'Idempotency-Key': key })
      forget(action, key)
      return result
    } catch (error) {
      const status = toApiError(error).status
      if (status >= 400 && status < 500 && status !== 409) forget(action, key)
      throw error
    }
  }

  return { withKey }
}
