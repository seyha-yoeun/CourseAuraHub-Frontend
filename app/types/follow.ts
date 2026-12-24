/** Whether I follow an instructor, and how many people do. */
export interface FollowStatus {
  handle: string
  /** False when signed out */
  following: boolean
  followers: number
}

export interface FollowedInstructor {
  handle: string
  name: string
  headline: string | null
  avatarUrl: string | null
  followedAt: string
}
