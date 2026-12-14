import type { Locale } from '~/composables/useT'

/**
 * Keeps the account's language (used for its emails and notifications) in step with the app's.
 * A language chosen in this browser is saved to the account; on a browser that hasn't chosen,
 * the account's language is used instead.
 */
export default defineNuxtPlugin(() => {
  const auth = useAuth()
  const { locale, setLocale } = useT()
  const chosen = useCookie<Locale | null>('locale')

  async function save(language: Locale) {
    try {
      await $fetch('/api/me/language', { method: 'PUT', body: { language }, credentials: 'include' })
      auth.updateUser({ language })
    } catch {
      // Not worth interrupting anyone over: the next sign-in or switch tries again
    }
  }

  watch(() => auth.user?.userId, () => {
    const user = auth.user
    if (!user) return
    if (!chosen.value && user.language) {
      setLocale(user.language)
    } else if (chosen.value && chosen.value !== user.language) {
      save(chosen.value)
    }
  }, { immediate: true })

  watch(locale, (value) => {
    if (auth.user && chosen.value === value && auth.user.language !== value) save(value)
  })
})
