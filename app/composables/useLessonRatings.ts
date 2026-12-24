import type { LessonRating, LessonRatingForm, LessonRatingSummary } from '~/types/lessonRating'

/** Thumbs up or down on a lesson, and the per-course report course staff read. */
export function useLessonRatings() {
  function minePath(lessonId: number) {
    return `/api/me/lessons/${lessonId}/rating`
  }

  /** My rating of the lesson, or null when I haven't rated it. */
  async function fetchMine(lessonId: number) {
    return (await $fetch<LessonRating | null>(minePath(lessonId))) ?? null
  }

  async function rate(lessonId: number, body: LessonRatingForm) {
    return await $fetch<LessonRating>(minePath(lessonId), { method: 'PUT', body })
  }

  async function removeRating(lessonId: number) {
    await $fetch(minePath(lessonId), { method: 'DELETE' })
  }

  /** Rated lessons of a course, the least helpful first. */
  async function fetchSummary(slug: string) {
    return await $fetch<LessonRatingSummary[]>(`/api/instructor/courses/${encodeURIComponent(slug)}/lesson-ratings`)
  }

  return { fetchMine, rate, removeRating, fetchSummary }
}
