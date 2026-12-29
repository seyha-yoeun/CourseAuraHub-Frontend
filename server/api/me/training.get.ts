export default defineEventHandler(async (event) => {
  return await backendRequest<unknown>(event, '/me/training', {
    fallbackMessage: 'Unable to load your assigned training',
  })
})
