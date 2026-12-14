import type { BecauseYouFinished } from '~/types'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)

  return await backendRequest<BecauseYouFinished[]>(event, '/me/recommendations/because-you-finished', {
    query: {
      courses: queryString(query.courses),
      limit: queryString(query.limit),
    },
    fallbackMessage: 'Unable to load recommendations',
  })
})
