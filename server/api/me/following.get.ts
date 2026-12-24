import type { FollowedInstructor } from '~/types/follow'

export default defineEventHandler(async (event) => {
  return await backendRequest<FollowedInstructor[]>(event, '/me/following', {
    fallbackMessage: 'Unable to load the instructors you follow',
  })
})
