export type OrganizationRole = 'owner' | 'manager' | 'member'

/** A team account. Owners and managers invite people and hand out the course seats it bought. */
export interface OrganizationSummary {
  slug: string
  name: string
  // The caller's role; null in the admin list
  role: OrganizationRole | null
  members: number
}

export interface OrganizationSeat {
  courseSlug: string
  courseTitle: string
  total: number
  used: number
}

export interface OrganizationMember {
  userId: string
  name: string
  email: string
  role: OrganizationRole
  joinedAt: string
}

export interface OrganizationDetail {
  slug: string
  name: string
  role: OrganizationRole | null
  seats: OrganizationSeat[]
  members: OrganizationMember[]
}

export interface OrganizationInvite {
  id: number
  email: string
  role: OrganizationRole
  expiresAt: string
  // The link to share; it is also emailed to the invitee
  inviteUrl: string
}

export interface OrganizationCourseProgress {
  courseSlug: string
  courseTitle: string
  completedLessons: number
  totalLessons: number
  completed: boolean
  certificateNumber: string | null
  // When the organization wants it finished; null means no deadline
  dueAt: string | null
  overdue: boolean
}

/** A member past a deadline who hasn't finished the course. */
export interface OverdueTraining {
  userId: string
  name: string
  email: string
  courseSlug: string
  courseTitle: string
  dueAt: string
  completedLessons: number
  totalLessons: number
}

/** One of my own unfinished courses with a deadline from an organization. */
export interface MyTraining {
  organizationName: string
  courseSlug: string
  courseTitle: string
  dueAt: string
  overdue: boolean
  completedLessons: number
  totalLessons: number
}

export interface OrganizationMemberProgress {
  userId: string
  name: string
  role: OrganizationRole
  courses: OrganizationCourseProgress[]
}

/** Totals on assigned training for managers; member rows are only in the CSV report. */
export interface OrganizationAnalytics {
  members: number
  // Members with at least one assigned course
  learners: number
  // Of those, who completed a lesson in the last 30 days
  activeLearners: number
  assignments: number
  completed: number
  completionRate: number
  overdue: number
  // Length of the completed lessons, an estimate
  minutesLearned: number
  courses: {
    courseSlug: string
    courseTitle: string
    seatsTotal: number
    seatsUsed: number
    assigned: number
    started: number
    completed: number
    averageProgress: number
    overdue: number
    minutesLearned: number
  }[]
}

/** A group of members for assigning courses and reporting; managers only. */
export interface OrganizationTeam {
  id: number
  name: string
  memberIds: string[]
}

export interface OrganizationTeamAssigned {
  assigned: number
  // Had the course before, so they got no seat and no new deadline
  alreadyEnrolled: number
  seat: OrganizationSeat
}
