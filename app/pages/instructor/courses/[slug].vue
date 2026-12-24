<template>
  <div class="flex flex-col gap-5">
    <NuxtLink to="/instructor" class="text-[13px] font-semibold text-brand-300 no-underline light:text-brand-700">{{ t('Back to My Courses') }}</NuxtLink>

    <div v-if="pending" class="h-40 animate-pulse rounded-[18px] bg-white/5 light:bg-slate-100" />
    <p v-else-if="error || !data" class="rounded-[18px] border border-white/10 bg-white/5 px-5 py-12 text-center text-[13px] text-white/45 light:border-slate-200 light:bg-white light:text-slate-500">{{ getErrorMessage(error, t('Unable to load this course')) }}</p>

    <template v-else>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-2xl font-extrabold tracking-tight text-slate-50 sm:text-[26px] light:text-slate-900">{{ data.course.title }}</h1>
          <div class="mt-2"><CourseStatusBadge :status="data.course.status" /></div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
        <NuxtLink :to="`/instructor/analytics/${data.course.slug}`" class="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 no-underline transition-colors hover:bg-white/10 light:border-slate-200 light:bg-slate-100 light:text-slate-700">{{ t('Analytics') }}</NuxtLink>
        <CourseChatButtons v-if="data.course.status === 'published'" :slug="data.course.slug" :groups="false" />
        <CourseExportButtons :slug="data.course.slug" />
        <button v-if="data.course.status === 'draft'" type="button" class="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 border-brand-500/40 bg-brand-500 text-white hover:bg-brand-600" :disabled="submitting" @click="submit">{{ t('Send for Review') }}</button>
        </div>
      </div>

      <p v-if="data.reviewNote" class="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-300 light:border-amber-200 light:bg-amber-50 light:text-amber-800">
        {{ t('An admin asked for changes: {reviewNote}', { reviewNote: data.reviewNote }) }}
      </p>
      <RevisionPanel :slug="data.course.slug" :pending="data.pendingRevision" @changed="refresh" />

      <p v-if="data.course.status === 'pending_review'" class="text-xs text-white/45 light:text-slate-500">{{ t('This course is being reviewed. You can edit it again if it\'s sent back.') }}</p>

      <CurriculumEditor v-else :slug="data.course.slug" @changed="refresh" />

      <QuizAttemptGrants :slug="data.course.slug" :students="students ?? []" />

      <PrerequisiteEditor :slug="data.course.slug" />

      <LiveSessionManager :slug="data.course.slug" />

      <section class="rounded-[18px] border border-white/10 bg-white/5 p-5 light:border-slate-200 light:bg-white">
        <h2 class="text-base font-bold text-slate-100 light:text-slate-900">{{ t('Learners') }}</h2>
        <p v-if="!students?.length" class="mt-2 text-xs text-white/45 light:text-slate-500">{{ t('Nobody has joined yet.') }}</p>
        <ul v-else class="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          <li v-for="student in students" :key="student.id" class="flex items-center gap-2.5">
            <img :src="student.avatar" :alt="student.name" class="size-8 rounded-full bg-white/5">
            <span class="min-w-0 flex-1 truncate text-[13px] text-slate-100 light:text-slate-900">{{ student.name }}</span>
            <span class="text-xs text-white/45 light:text-slate-500">{{ student.completed ? t('Completed') : t('In progress') }}</span>
          </li>
        </ul>
      </section>

      <AnnouncementManager :slug="data.course.slug" :published="data.course.status === 'published'" />

      <SurveyManager :slug="data.course.slug" />

      <LessonRatingReport v-if="data.course.status === 'published'" :slug="data.course.slug" />

      <CourseReviews v-if="data.course.status === 'published'" :slug="data.course.slug" can-reply />
    </template>
  </div>
</template>

<script setup lang="ts">
import QuizAttemptGrants from '~/components/courses/QuizAttemptGrants.vue'
import CourseExportButtons from '~/components/courses/CourseExportButtons.vue'
import CourseChatButtons from '~/components/chat/CourseChatButtons.vue'
import CourseStatusBadge from '~/components/courses/CourseStatusBadge.vue'
import RevisionPanel from '~/components/courses/RevisionPanel.vue'
import CurriculumEditor from '~/components/courses/CurriculumEditor.vue'
import PrerequisiteEditor from '~/components/courses/PrerequisiteEditor.vue'
import LiveSessionManager from '~/components/courses/LiveSessionManager.vue'
import AnnouncementManager from '~/components/courses/AnnouncementManager.vue'
import CourseReviews from '~/components/learning/CourseReviews.vue'
import SurveyManager from '~/components/courses/SurveyManager.vue'
import LessonRatingReport from '~/components/courses/LessonRatingReport.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useInstructor } from '~/composables/useInstructor'
import { getErrorMessage } from '~/utils/apiError'

const { t } = useT()

definePageMeta({ requiresStaff: true })

const route = useRoute()
const toast = useAppToast()
const { fetchCourse, fetchStudents, submitForReview } = useInstructor()
const slug = computed(() => String(route.params.slug))

const { data, pending, error, refresh } = await useAsyncData(() => `instructor-course-${slug.value}`, () => fetchCourse(slug.value), { server: false, watch: [slug] })
const { data: students } = await useAsyncData(() => `instructor-students-${slug.value}`, () => fetchStudents(slug.value), { server: false, watch: [slug] })

useHead({ title: computed(() => data.value?.course.title ?? 'Course') })

const submitting = ref(false)

async function submit() {
  submitting.value = true
  try {
    data.value = await submitForReview(slug.value)
    toast.success(t('Sent for Review'), t('You\'ll be notified when an admin has reviewed it.'))
  } catch (err) {
    toast.error(t('Not Sent'), getErrorMessage(err, t('Unable to send this course for review')))
  } finally {
    submitting.value = false
  }
}
</script>
