export default defineEventHandler(async (event) => {
  const revoked = await backendRequest<number>(event, '/auth/sessions/revoke-others', {
    method: 'POST',
    csrf: true,
    fallbackMessage: 'Unable to sign out your other devices',
  })

  return { revoked: Number(revoked) || 0 }
})
