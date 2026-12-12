import type { AdminQuiz, Quiz, QuizAttemptGrant, QuizFormData, QuizPracticeResult, QuizPracticeRound, QuizResult } from '~/types'

export function useQuiz() {
  async function fetchQuiz(lessonId: number) {
    return await $fetch<Quiz>(`/api/me/lessons/${lessonId}/quiz`)
  }

  /** Draws a timed, pooled or shuffled quiz's questions and starts its clock, or returns the attempt in progress. */
  async function startQuiz(lessonId: number) {
    return await $fetch<Quiz>(`/api/me/lessons/${lessonId}/quiz/start`, { method: 'POST' })
  }

  async function submitQuiz(lessonId: number, answers: Record<number, number>) {
    return await $fetch<QuizResult>(`/api/me/lessons/${lessonId}/quiz/attempts`, { method: 'POST', body: { answers } })
  }

  /** An ungraded round drawn at random; count defaults to the quiz's questions per attempt, or all. */
  async function practiceRound(lessonId: number, count?: number) {
    return await $fetch<QuizPracticeRound>(`/api/me/lessons/${lessonId}/quiz/practice`, {
      query: count ? { count } : undefined,
    })
  }

  /** Says which practice answers were right; never counts as an attempt. */
  async function checkPractice(lessonId: number, answers: Record<number, number>) {
    return await $fetch<QuizPracticeResult>(`/api/me/lessons/${lessonId}/quiz/practice/answers`, {
      method: 'POST',
      body: { answers },
    })
  }

  async function fetchAdminQuiz(lessonId: number) {
    return await $fetch<AdminQuiz>(`/api/admin/lessons/${lessonId}/quiz`)
  }

  async function saveQuiz(lessonId: number, data: QuizFormData) {
    return await $fetch<AdminQuiz>(`/api/admin/lessons/${lessonId}/quiz`, { method: 'PUT', body: data })
  }

  /** Extra attempts for one enrolled learner beyond the quiz's limit. Course staff only. */
  async function grantAttempts(lessonId: number, studentId: number, extraAttempts = 1) {
    return await $fetch<QuizAttemptGrant>(`/api/admin/lessons/${lessonId}/quiz/attempt-grants`, {
      method: 'POST',
      body: { studentId, extraAttempts }
    })
  }

  return { fetchQuiz, startQuiz, submitQuiz, practiceRound, checkPractice, fetchAdminQuiz, saveQuiz, grantAttempts }
}
