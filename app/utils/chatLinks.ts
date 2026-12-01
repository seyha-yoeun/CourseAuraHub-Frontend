// Links to this app's own course, lesson and learning-path pages, which chat shows as cards. Only the app's own
// origin counts, so a card never makes anyone's browser (or the server) fetch an outside website.

export type ChatAppLink =
  | { kind: 'course', slug: string, to: string }
  | { kind: 'lesson', slug: string, lessonId: number, to: string }
  | { kind: 'path', slug: string, to: string }

const SLUG = /^[\w-]+$/

/** The app page a link points at, when it's one chat can show as a card; null for anything else. */
export function parseAppLink(href: string, origins: string[]): ChatAppLink | null {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return null
  }
  if (!origins.includes(url.origin)) return null
  const [section, slug, extra] = url.pathname.split('/').filter(Boolean)
  if (!slug || extra || !SLUG.test(slug)) return null
  if (section === 'courses') return { kind: 'course', slug, to: `/courses/${slug}` }
  if (section === 'learning-paths') return { kind: 'path', slug, to: `/learning-paths/${slug}` }
  if (section === 'learn') {
    const lessonId = Number(url.searchParams.get('lesson'))
    return Number.isInteger(lessonId) && lessonId > 0
      ? { kind: 'lesson', slug, lessonId, to: `/learn/${slug}?lesson=${lessonId}` }
      : { kind: 'course', slug, to: `/learn/${slug}` }
  }
  return null
}

/** The origins that count as this app: where the page runs, and the configured public site URL. */
export function appOrigins(siteUrl?: string | null): string[] {
  const origins = new Set<string>()
  if (import.meta.client) origins.add(window.location.origin)
  if (siteUrl) {
    try {
      origins.add(new URL(siteUrl).origin)
    } catch {
      // A malformed setting just doesn't count
    }
  }
  return [...origins]
}
