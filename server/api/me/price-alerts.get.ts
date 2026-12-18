export default defineEventHandler(async (event) => {
  return await backendRequest<unknown>(event, '/me/price-alerts', {
    fallbackMessage: 'Unable to load your price alert setting',
  })
})
