export default defineEventHandler(async (event) => {
  const slug = encodeURIComponent(getRouterParam(event, 'slug') ?? '')
  // Not queryString(): "all" is a word people can search for
  const q = String(getQuery(event).q ?? '')

  return await backendRequest<unknown>(event, `/me/courses/${slug}/transcript-search`, {
    query: { q },
    fallbackMessage: 'Unable to search the videos',
  })
})
