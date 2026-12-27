<template>
  <section :class="cardClass">
    <h2 class="flex items-center gap-2" :class="sectionTitle">
      <Megaphone :size="17" class="text-brand-400" aria-hidden="true" /> {{ t('Announcements') }}
    </h2>
    <p class="mt-0.5 text-xs text-white/45 light:text-slate-500">
      {{ t('Write to everyone enrolled, or only the learners who need it. They\'re notified, including on Telegram. Up to 5 a day.') }}
    </p>

    <p v-if="!published" class="mt-3 rounded-xl border border-white/8 bg-white/3 px-3.5 py-2.5 text-xs text-white/50 light:border-slate-200 light:bg-slate-50 light:text-slate-500">
      {{ t('You can save drafts now, and send them once the course is published.') }}
    </p>

    <form ref="formRef" class="mt-4 flex flex-col gap-3" @submit.prevent="submit(form.publishAt ? 'schedule' : 'send')">
      <p v-if="editing" class="flex items-center justify-between gap-3 text-xs font-semibold text-brand-300 light:text-brand-700">
        <span class="min-w-0 truncate">{{ t('Editing "{title}"', { title: editing.title }) }}</span>
        <button type="button" :class="neutralAction" class="shrink-0" :disabled="saving !== null" @click="resetForm">{{ t('Cancel editing') }}</button>
      </p>

      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label :class="labelClass" :for="`${uid}-audience`">{{ t('Send to') }}</label>
          <AppDropdown :id="`${uid}-audience`" :model-value="form.audience" :options="audienceOptions" @update:model-value="setAudience" />
        </div>
        <div v-if="form.audience === 'stuck'">
          <label :class="labelClass" :for="`${uid}-lesson`">{{ t('Next lesson') }}</label>
          <AppDropdown :id="`${uid}-lesson`" :model-value="form.lessonId ?? ''" :options="lessonOptions" :placeholder="t('Pick a lesson')" @update:model-value="form.lessonId = Number($event)" />
        </div>
        <div v-if="usesDays">
          <label :class="labelClass" :for="`${uid}-days`">{{ t('Days without activity') }}</label>
          <input :id="`${uid}-days`" v-model.number="form.days" type="number" min="1" max="365" step="1" required :class="inputClass">
        </div>
      </div>
      <p class="text-xs text-white/50 light:text-slate-500" aria-live="polite">{{ audienceSummary }}</p>

      <input v-model="form.title" type="text" required maxlength="150" :placeholder="t('Title, e.g. Live Q&A this Friday')" :aria-label="t('Announcement title')" :class="inputClass">
      <div>
        <textarea v-model="form.body" required maxlength="5000" rows="3" :placeholder="t('Message to your learners')" :aria-label="t('Announcement message')" :class="inputClass" />
        <p class="text-[11px] text-white/35 light:text-slate-400">{{ form.body.length }}/5000</p>
      </div>

      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="w-full sm:w-60">
          <label :class="labelClass" :for="`${uid}-when`">{{ t('Send later (optional)') }}</label>
          <input :id="`${uid}-when`" v-model="form.publishAt" type="datetime-local" :class="inputClass">
        </div>
        <div class="flex w-full flex-col-reverse gap-2.5 sm:w-auto sm:flex-row">
          <button type="button" :class="neutralAction" class="px-4 py-2" :disabled="!canSave" @click="submit('draft')">{{ t('Save draft') }}</button>
          <button type="submit" :class="primaryButton" :disabled="!canSave || !published || (!form.publishAt && recipients === 0)">
            <Loader2 v-if="saving" :size="14" class="animate-spin" aria-hidden="true" />
            <CalendarClock v-else-if="form.publishAt" :size="14" aria-hidden="true" />
            <Send v-else :size="14" aria-hidden="true" />
            {{ form.publishAt ? t('Schedule') : t('Send now') }}
          </button>
        </div>
      </div>
    </form>

    <div class="mt-5 border-t border-white/8 pt-4 light:border-slate-200">
      <div v-if="pending" class="flex flex-col gap-2">
        <div v-for="i in 2" :key="i" class="h-14 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
      </div>
      <p v-else-if="loadError" class="text-xs text-rose-300 light:text-rose-700">{{ loadError }}</p>
      <p v-else-if="!items.length" class="text-xs text-white/45 light:text-slate-500">{{ t('No announcements yet.') }}</p>
      <template v-else>
        <div v-for="group in groups" :key="group.label" class="not-first:mt-5">
          <h3 class="text-[13px] font-semibold text-slate-200 light:text-slate-800">{{ group.label }}</h3>
          <ul class="m-0 mt-3 flex list-none flex-col gap-2.5 p-0">
            <li v-for="item in group.items" :key="item.id" class="rounded-xl border border-white/8 bg-white/3 p-3.5 light:border-slate-200 light:bg-slate-50">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-[13px] font-semibold wrap-break-word text-slate-100 light:text-slate-900">{{ item.title }}</p>
                  <p class="mt-0.5 text-[11px] text-white/40 light:text-slate-500">{{ item.authorName }} · {{ timing(item) }}</p>
                  <p v-if="item.audience" class="mt-0.5 text-[11px] text-white/40 light:text-slate-500">{{ audienceLabel(item) }}</p>
                </div>
                <div class="flex shrink-0 items-center gap-1">
                  <button v-if="isUnsent(item)" type="button" :class="neutralAction" :disabled="saving !== null" @click="edit(item)">{{ t('Edit') }}</button>
                  <button
                    type="button"
                    class="cursor-pointer rounded-lg p-1.5 text-white/40 transition-colors hover:bg-rose-500/15 hover:text-rose-300 light:text-slate-400 light:hover:bg-rose-50 light:hover:text-rose-600"
                    :aria-label="t('Delete announcement')"
                    @click="toDelete = item"
                  >
                    <Trash2 :size="14" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p class="mt-2 text-xs whitespace-pre-line text-white/65 light:text-slate-600">{{ item.body }}</p>
            </li>
          </ul>
        </div>
      </template>
    </div>

    <ConfirmDeleteModal
      :is-open="Boolean(toDelete)"
      :title="t('Delete announcement')"
      :description="toDelete && isUnsent(toDelete) ? t('It hasn\'t been sent, so no learner will get it.') : t('Learners who were already notified keep their notification.')"
      :item-name="toDelete?.title"
      :loading="deleting"
      @close="toDelete = null"
      @confirm="confirmDelete"
    />
  </section>
</template>

<script setup lang="ts">
import { CalendarClock, Loader2, Megaphone, Send, Trash2 } from 'lucide-vue-next'
import type { Lesson } from '~/types'
import type { Announcement, AnnouncementAudience, AnnouncementAudienceType } from '~/types/announcement'
import AppDropdown from '~/components/shared/AppDropdown.vue'
import ConfirmDeleteModal from '~/components/shared/ConfirmDeleteModal.vue'
import { useAnnouncements } from '~/composables/useAnnouncements'
import { useAppToast } from '~/composables/useAppToast'
import { flattenLessons, useCurriculum } from '~/composables/useCurriculum'
import { getErrorMessage } from '~/utils/apiError'
import { formatDateTime, formatTimeAgo, fromLocalInput, toLocalInput } from '~/utils/dateTime'
import { cardClass, inputClass, labelClass, neutralAction, primaryButton, sectionTitle } from '~/utils/ui'

/** Compose, schedule and manage a course's announcements, for its admins and owning instructor. */
const props = defineProps<{ slug: string, published: boolean }>()

const { t } = useT()
const toast = useAppToast()
const uid = useId()
const { fetchForStaff, countAudience, create, update, publish, remove } = useAnnouncements()
const { fetchCurriculum } = useCurriculum()

// The backend's defaults
const DEFAULT_DAYS: Partial<Record<AnnouncementAudienceType, number>> = { inactive: 14, stuck: 7 }

const form = reactive({
  title: '',
  body: '',
  publishAt: '',
  audience: 'all' as AnnouncementAudienceType,
  days: 14 as number | '',
  lessonId: null as number | null
})
const formRef = ref<HTMLFormElement | null>(null)
const editing = ref<Announcement | null>(null)
const saving = ref<'draft' | 'schedule' | 'send' | null>(null)

const items = ref<Announcement[]>([])
const pending = ref(true)
const loadError = ref('')
const deleting = ref(false)
const toDelete = ref<Announcement | null>(null)

const audienceOptions = computed<{ value: AnnouncementAudienceType, label: string }[]>(() => [
  { value: 'all', label: t('Everyone enrolled') },
  { value: 'inactive', label: t('Inactive learners') },
  { value: 'not_started', label: t('Haven\'t started') },
  { value: 'stuck', label: t('Stuck on a lesson') },
  { value: 'finished_no_review', label: t('Finished, no review yet') }
])
const usesDays = computed(() => form.audience in DEFAULT_DAYS)

function setAudience(value: string | number) {
  form.audience = value as AnnouncementAudienceType
  form.days = DEFAULT_DAYS[form.audience] ?? 14
}

/** The chosen audience, or null while its days or lesson are missing */
const audience = computed<AnnouncementAudience | null>(() => {
  const chosen: AnnouncementAudience = { type: form.audience }
  if (usesDays.value) {
    if (form.days === '' || !Number.isInteger(form.days) || form.days < 1 || form.days > 365) return null
    chosen.days = form.days
  }
  if (form.audience === 'stuck') {
    if (!form.lessonId) return null
    chosen.lessonId = form.lessonId
  }
  return chosen
})
const canSave = computed(() => saving.value === null && audience.value !== null && Boolean(form.title.trim() && form.body.trim()))

// Lessons, loaded the first time "stuck" is chosen
const lessons = ref<Lesson[] | null>(null)
const lessonOptions = computed(() => (lessons.value ?? []).map(lesson => ({ value: lesson.id, label: lesson.title })))

watch(() => form.audience, async (type) => {
  if (type !== 'stuck' || lessons.value) return
  try {
    lessons.value = flattenLessons(await fetchCurriculum(props.slug))
  } catch (err) {
    toast.error(t('Lessons not loaded'), getErrorMessage(err, t('Unable to load this course\'s lessons')))
  }
})

// How many learners are in the audience now; null when unknown
const recipients = ref<number | null>(null)
let countTimer: ReturnType<typeof setTimeout> | undefined
let countRequest = 0

function refreshCount() {
  clearTimeout(countTimer)
  const request = ++countRequest
  const chosen = audience.value
  recipients.value = null
  if (!chosen) return
  countTimer = setTimeout(async () => {
    try {
      const count = await countAudience(props.slug, chosen)
      if (request === countRequest) recipients.value = count
    } catch {
      // The count is only a hint; sending still works without it
    }
  }, 300)
}
onBeforeUnmount(() => clearTimeout(countTimer))

const audienceSummary = computed(() => {
  const hints: Record<AnnouncementAudienceType, string> = {
    all: t('Everyone taking this course.'),
    inactive: t('Not finished, with no activity in this course for that many days.'),
    not_started: t('Enrolled, but haven\'t opened or completed a lesson.'),
    stuck: t('This is their next lesson, with no activity for that many days.'),
    finished_no_review: t('Finished the course without leaving a review.')
  }
  const hint = hints[form.audience]
  if (recipients.value === null) return hint
  if (recipients.value === 0) return `${hint} ${t('No learners right now.')}`
  return `${hint} ${recipients.value === 1 ? t('1 learner right now.') : t('{count} learners right now.', { count: recipients.value })}`
})

const isUnsent = (item: Announcement) => item.status === 'draft' || item.status === 'scheduled'

const groups = computed(() => [
  { label: t('Drafts and scheduled'), items: items.value.filter(isUnsent) },
  { label: t('Sent'), items: items.value.filter(item => !isUnsent(item)) }
].filter(group => group.items.length))

function timing(item: Announcement) {
  if (item.status === 'draft') return t('Draft')
  if (item.status === 'scheduled') return t('Goes out {date}', { date: formatDateTime(item.publishAt) })
  return formatTimeAgo(item.sentAt ?? item.createdAt)
}

function audienceLabel(item: Announcement) {
  const target = item.audience
  if (!target) return ''
  const parts = [audienceOptions.value.find(option => option.value === target.type)?.label ?? target.type]
  if (target.type === 'stuck') parts.push(target.lessonTitle ?? t('Lesson deleted'))
  if (target.days) parts.push(t('{days} days without activity', { days: target.days }))
  if (typeof item.recipients === 'number') {
    parts.push(item.recipients === 1 ? t('Sent to 1 learner') : t('Sent to {count} learners', { count: item.recipients }))
  }
  return parts.join(' · ')
}

function resetForm() {
  editing.value = null
  form.title = ''
  form.body = ''
  form.publishAt = ''
  form.lessonId = null
  setAudience('all')
}

function edit(item: Announcement) {
  editing.value = item
  form.title = item.title
  form.body = item.body
  // A planned time that has passed can't be saved again
  form.publishAt = item.publishAt && new Date(item.publishAt) > new Date() ? toLocalInput(item.publishAt) : ''
  setAudience(item.audience?.type ?? 'all')
  if (item.audience?.days) form.days = item.audience.days
  form.lessonId = item.audience?.lessonId ?? null
  formRef.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

async function load() {
  loadError.value = ''
  try {
    items.value = (await fetchForStaff(props.slug)).content
  } catch (err) {
    loadError.value = getErrorMessage(err, t('Unable to load announcements'))
  } finally {
    pending.value = false
  }
}

async function submit(action: 'draft' | 'schedule' | 'send') {
  if (!audience.value) return
  const target = editing.value
  const data = {
    title: form.title.trim(),
    body: form.body.trim(),
    audience: audience.value,
    publishAt: fromLocalInput(form.publishAt)
  }
  saving.value = action
  try {
    if (target) {
      // Sending now saves the edits as a draft first
      await update(props.slug, target.id, { ...data, draft: action !== 'schedule' })
      if (action === 'send') await publish(props.slug, target.id)
    } else {
      await create(props.slug, { ...data, draft: action === 'draft' })
    }
    resetForm()
    if (action === 'send') toast.success(t('Announcement sent'), t('Your learners have been notified.'))
    else toast.success(action === 'draft' ? t('Draft saved') : t('Announcement scheduled'))
  } catch (err) {
    toast.error(action === 'send' ? t('Not sent') : t('Not saved'), getErrorMessage(err, t('Unable to save this announcement')))
  } finally {
    saving.value = null
  }
  await load()
}

async function confirmDelete() {
  const target = toDelete.value
  if (!target) return
  deleting.value = true
  try {
    await remove(props.slug, target.id)
    items.value = items.value.filter(item => item.id !== target.id)
    if (editing.value?.id === target.id) resetForm()
    toDelete.value = null
  } catch (err) {
    toast.error(t('Not deleted'), getErrorMessage(err, t('Unable to delete this announcement')))
  } finally {
    deleting.value = false
  }
}

watch(() => props.slug, () => {
  resetForm()
  lessons.value = null
  load()
}, { immediate: true })
watch([audience, () => props.slug], refreshCount, { immediate: true })
</script>
