import type { FollowStatus } from '~/types/follow'

export default defineEventHandler(async (event) => {
  const handle = getRouterParam(event, 'handle')

  if (!handle) {
    throw createError({ statusCode: 400, statusMessage: 'Instructor handle is required' })
  }

  // Signed out still gets the count; signed in also learns whether they follow
  return await backendRequest<FollowStatus>(event, `/instructors/${encodeURIComponent(handle)}/followers`, {
    optionalAuth: true,
    fallbackMessage: 'Unable to load followers',
  })
})
