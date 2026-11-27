<template>
  <ChatDialog
    :is-open="message !== null"
    :title="t('Post to lesson Q&A')"
    :description="t('Ask this as a question on a lesson, where the instructor answers and everyone taking the course can find it later.')"
    wide
    @close="$emit('close')"
  >
    <div v-if="loading" class="flex flex-col gap-2" aria-hidden="true">
      <div v-for="n in 5" :key="n" class="h-9 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
    </div>
    <p v-else-if="error" class="py-6 text-center text-[13px] text-white/45 light:text-slate-500">{{ error }}</p>

    <form v-else id="post-to-lesson" class="flex flex-col gap-4" @submit.prevent="post">
      <fieldset>
        <legend :class="labelClass">{{ t('Lesson') }}</legend>
        <div class="flex max-h-64 flex-col gap-3 overflow-y-auto overscroll-contain rounded-xl border border-white/10 p-2 light:border-slate-200">
          <section v-for="section in sections" :key="section.id">
            <p class="px-2 pb-1 text-[11px] font-bold tracking-wide text-white/40 uppercase light:text-slate-400">{{ section.title }}</p>
            <label
              v-for="lesson in section.lessons"
              :key="lesson.id"
              class="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] transition-colors"
              :class="[
                lesson.locked ? 'cursor-not-allowed opacity-45' : 'cursor-pointer hover:bg-white/5 light:hover:bg-slate-50',
                lessonId === lesson.id && 'bg-brand-500/12 light:bg-brand-50',
              ]"
            >
              <input v-model="lessonId" type="radio" name="post-to-lesson" class="size-4 accent-brand-500" :value="lesson.id" :disabled="lesson.locked">
              <span class="min-w-0 flex-1 truncate text-slate-100 light:text-slate-900">{{ lesson.title }}</span>
              <Lock v-if="lesson.locked" :size="12" class="shrink-0 text-white/40 light:text-slate-400" :aria-label="t('Locked')" />
            </label>
          </section>
          <p v-if="!sections.length" class="px-2 py-4 text-center text-xs text-white/45 light:text-slate-500">{{ t('This course has no lessons yet.') }}</p>
        </div>
      </fieldset>

      <div>
        <label :class="labelClass" for="post-to-lesson-body">{{ t('Question') }}</label>
        <textarea id="post-to-lesson-body" v-model="body" rows="4" maxlength="4000" required :class="inputClass" class="resize-y" />
      </div>
    </form>

    <template #footer>
      <button type="button" :class="neutralAction" class="px-4! py-2!" @click="$emit('close')">{{ t('Cancel') }}</button>
      <button type="submit" form="post-to-lesson" :class="primaryButton" :disabled="busy || !lessonId || !body.trim()">
        <Loader2 v-if="busy" :size="15" class="animate-spin" /><GraduationCap v-else :size="15" /> {{ t('Post question') }}
      </button>
    </template>
  </ChatDialog>
</template>

<script setup lang="ts">
import { GraduationCap, Loader2, Lock } from 'lucide-vue-next'
import type { CourseSection } from '~/types'
import type { ChatCourseRef, PendingChatMessage } from '~/types/chat'
import ChatDialog from '~/components/chat/ChatDialog.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useCurriculum } from '~/composables/useCurriculum'
import { useLessonTools } from '~/composables/useLessonTools'
import { getErrorMessage } from '~/utils/apiError'
import { stripFormatting } from '~/utils/chatText'
import { inputClass, labelClass, neutralAction, primaryButton } from '~/utils/ui'

/**
 * Turns a chat message into a question on one of the course's lessons, through the lesson Q&A the course
 * already has (it's posted as the signed-in person; only lessons they can open can be picked).
 */
const props = defineProps<{
  // The message to post; null when closed
  message: PendingChatMessage | null
  course: ChatCourseRef | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useT()
const toast = useAppToast()
const { fetchCurriculum } = useCurriculum()
const { askQuestion } = useLessonTools()

const sections = ref<CourseSection[]>([])
const lessonId = ref<number | null>(null)
const body = ref('')
const loading = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)

async function load() {
  const course = props.course
  if (!course) return
  loading.value = true
  error.value = null
  try {
    const curriculum = await fetchCurriculum(course.slug)
    sections.value = curriculum.sections.filter(section => section.lessons.length)
    lessonId.value = curriculum.nextLessonId
      ?? sections.value.flatMap(section => section.lessons).find(lesson => !lesson.locked)?.id
      ?? null
  } catch (err) {
    error.value = getErrorMessage(err, t('Unable to load the lessons'))
  } finally {
    loading.value = false
  }
}

async function post() {
  const course = props.course
  if (!course || !lessonId.value || !body.value.trim()) return
  busy.value = true
  try {
    const lesson = lessonId.value
    await askQuestion(lesson, body.value.trim())
    toast.success(t('Question posted'), t('It is on the lesson now.'), {
      action: { label: t('Open lesson'), onClick: () => navigateTo(`/learn/${course.slug}?lesson=${lesson}`) },
    })
    emit('close')
  } catch (err) {
    toast.error(t('Question not posted'), getErrorMessage(err, t('Unable to post your question')))
  } finally {
    busy.value = false
  }
}

watch(() => props.message, (message) => {
  if (!message) return
  body.value = stripFormatting(message.body ?? '').trim()
  load()
}, { immediate: true })
</script>
