export type LessonRatingReason = 'unclear' | 'too_fast' | 'too_slow' | 'outdated' | 'broken' | 'other'

/** A learner's own rating of a lesson. */
export interface LessonRating {
  lessonId: number
  helpful: boolean
  reason: LessonRatingReason | null
  comment: string | null
  updatedAt: string
}

export interface LessonRatingForm {
  helpful: boolean
  reason?: LessonRatingReason | null
  comment?: string | null
}

/** How one lesson is rated, for course staff. Never says who rated. */
export interface LessonRatingSummary {
  lessonId: number
  title: string
  sectionTitle: string
  helpful: number
  notHelpful: number
  helpfulPercent: number
  needsAttention: boolean
  /** Reason → count, most common first */
  reasons: Partial<Record<LessonRatingReason, number>>
  recentComments: string[]
}

/** Labels for the reasons, in the order learners pick from. */
export const LESSON_RATING_REASONS: { value: LessonRatingReason, label: string }[] = [
  { value: 'unclear', label: 'Hard to follow' },
  { value: 'too_fast', label: 'Too fast' },
  { value: 'too_slow', label: 'Too slow' },
  { value: 'outdated', label: 'Out of date' },
  { value: 'broken', label: 'Something is broken' },
  { value: 'other', label: 'Something else' },
]
