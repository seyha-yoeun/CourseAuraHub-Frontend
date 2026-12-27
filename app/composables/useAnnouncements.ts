import type { Announcement, AnnouncementAudience, AnnouncementForm, AnnouncementPage } from '~/types/announcement'

/** Messages from course staff to everyone enrolled or a group of them. Sending one also notifies each learner. */
export function useAnnouncements() {
  async function fetchForStaff(slug: string, page = 0, size = 20) {
    return await $fetch<AnnouncementPage>(`/api/instructor/courses/${slug}/announcements`, { query: { page, size } })
  }

  async function countAudience(slug: string, audience: AnnouncementAudience) {
    return (await $fetch<{ recipients: number }>(`/api/instructor/courses/${slug}/announcements/audience`, { query: audience })).recipients
  }

  /** Sends it now, unless it's a draft or has a publish time */
  async function create(slug: string, data: AnnouncementForm) {
    return await $fetch<Announcement>(`/api/instructor/courses/${slug}/announcements`, { method: 'POST', body: data })
  }

  async function update(slug: string, id: number, data: Partial<AnnouncementForm>) {
    return await $fetch<Announcement>(`/api/instructor/courses/${slug}/announcements/${id}`, { method: 'PATCH', body: data })
  }

  /** Sends a draft or scheduled announcement now */
  async function publish(slug: string, id: number) {
    return await $fetch<Announcement>(`/api/instructor/courses/${slug}/announcements/${id}/publish`, { method: 'POST' })
  }

  async function remove(slug: string, id: number) {
    return await $fetch(`/api/instructor/courses/${slug}/announcements/${id}`, { method: 'DELETE' })
  }

  async function fetchForLearner(slug: string, page = 0, size = 20) {
    return await $fetch<AnnouncementPage>(`/api/me/courses/${slug}/announcements`, { query: { page, size } })
  }

  return { fetchForStaff, countAudience, create, update, publish, remove, fetchForLearner }
}
