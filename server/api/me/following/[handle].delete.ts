import type { FollowStatus } from '~/types/follow'

export default defineEventHandler(async (event) => {
  const handle = getRouterParam(event, 'handle')

  if (!handle) {
    throw createError({ statusCode: 400, statusMessage: 'Instructor handle is required' })
  }

  return await backendRequest<FollowStatus>(event, `/me/following/${encodeURIComponent(handle)}`, {
    method: 'DELETE',
    csrf: true,
    fallbackMessage: 'Unable to unfollow this instructor',
  })
})
