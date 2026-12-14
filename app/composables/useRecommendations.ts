import type { BecauseYouFinished, Course } from '~/types'

/** Related courses for a course page, and personal suggestions from enrolled, wishlisted and finished courses. */
export function useRecommendations() {
  async function fetchRelated(slug: string, limit = 3) {
    return await $fetch<Course[]>(`/api/courses/${slug}/related`, { query: { limit } })
  }

  async function fetchRecommendations(limit = 3) {
    return await $fetch<Course[]>('/api/me/recommendations', { query: { limit } })
  }

  /** Courses that follow on from each of the learner's most recently finished courses; empty until they finish one. */
  async function fetchBecauseYouFinished(courses = 2, limit = 3) {
    return await $fetch<BecauseYouFinished[]>('/api/me/recommendations/because-you-finished', { query: { courses, limit } })
  }

  return { fetchRelated, fetchRecommendations, fetchBecauseYouFinished }
}
