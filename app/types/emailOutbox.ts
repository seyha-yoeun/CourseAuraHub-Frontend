// The email outbox (admin): emails waiting, sent, failed or expired. Bodies never leave the backend.

export type EmailOutboxStatus = 'PENDING' | 'SENT' | 'FAILED' | 'EXPIRED'

export interface EmailOutboxEntry {
  id: number
  recipient: string
  subject: string
  status: EmailOutboxStatus
  attempts: number
  /** The kind of the last failure (an exception class), never the mail server's message */
  lastError: string | null
  createdAt: string
  nextAttemptAt: string | null
  sentAt: string | null
  /** When what it carries (a code, a link) stops working */
  expiresAt: string | null
  /** A failed email that still has its body and hasn't expired */
  canRetry: boolean
}

export interface EmailOutboxPage {
  items: EmailOutboxEntry[]
  total: number
  page: number
  size: number
}
