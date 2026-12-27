export type AnnouncementAudienceType = 'all' | 'inactive' | 'not_started' | 'stuck' | 'finished_no_review'

/** Who an announcement goes to. `days` is for inactive and stuck, `lessonId` for stuck. */
export interface AnnouncementAudience {
  type: AnnouncementAudienceType
  days?: number | null
  lessonId?: number | null
}

export interface Announcement {
  id: number
  courseSlug: string
  title: string
  body: string
  authorName: string
  status?: 'draft' | 'scheduled' | 'sent'
  publishAt?: string | null
  sentAt?: string | null
  createdAt: string
  /** Staff only; null in a learner's list */
  audience?: (AnnouncementAudience & { lessonTitle: string | null }) | null
  /** How many learners it was sent to; staff only, null for older ones */
  recipients?: number | null
}

export interface AnnouncementPage {
  content: Announcement[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface AnnouncementForm {
  title: string
  body: string
  /** True saves without sending */
  draft?: boolean
  /** A future time schedules it; left out, it's sent now */
  publishAt?: string
  audience?: AnnouncementAudience
}
