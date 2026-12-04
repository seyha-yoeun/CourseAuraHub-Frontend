import type { EmailOutboxEntry, EmailOutboxPage, EmailOutboxStatus } from '~/types/emailOutbox'

/** Admin view of the email outbox: what was sent, what is waiting, and resending emails that failed. */
export function useEmailOutbox() {
  async function list(status: EmailOutboxStatus | 'all', page: number, size = 20) {
    return await $fetch<EmailOutboxPage>('/api/admin/emails', { query: { status, page, size } })
  }

  /** Queues a failed email again from its first attempt; the backend sends it straight away. */
  async function retry(id: number) {
    return await $fetch<EmailOutboxEntry>(`/api/admin/emails/${id}/retry`, { method: 'POST' })
  }

  return { list, retry }
}
