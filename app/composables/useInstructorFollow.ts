import type { FollowedInstructor, FollowStatus } from '~/types/follow'

/** Follow instructors to hear about their new courses and live classes. */
export function useInstructorFollow() {
  function followPath(handle: string) {
    return `/api/me/following/${encodeURIComponent(handle)}`
  }

  /** Works signed out too: following is then false. */
  async function fetchStatus(handle: string) {
    return await $fetch<FollowStatus>(`/api/instructors/${encodeURIComponent(handle)}/followers`)
  }

  async function follow(handle: string) {
    return await $fetch<FollowStatus>(followPath(handle), { method: 'PUT' })
  }

  async function unfollow(handle: string) {
    return await $fetch<FollowStatus>(followPath(handle), { method: 'DELETE' })
  }

  async function fetchFollowing() {
    return await $fetch<FollowedInstructor[]>('/api/me/following')
  }

  return { fetchStatus, follow, unfollow, fetchFollowing }
}
