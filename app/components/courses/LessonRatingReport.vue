<template>
  <section :class="cardClass" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 :id="`${uid}-title`" :class="sectionTitle">{{ t('Lesson ratings') }}</h2>
        <p class="mt-1 text-xs text-white/45 light:text-slate-500">
          {{ t('How learners rate each lesson, the least helpful first. You see counts and comments, never who rated.') }}
        </p>
      </div>
      <span
        v-if="flagged > 0"
        class="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/12 px-2.5 py-0.75 text-[11px] font-semibold text-amber-300 light:border-amber-300 light:bg-amber-50 light:text-amber-800"
      >
        <AlertTriangle :size="12" aria-hidden="true" />
        {{ flagged === 1 ? t('1 lesson needs attention') : t('{count} lessons need attention', { count: flagged }) }}
      </span>
    </div>

    <div v-if="pending" class="mt-3 h-16 animate-pulse rounded-[14px] bg-white/5 light:bg-slate-100" />
    <p v-else-if="error" class="mt-3 text-xs text-rose-400">{{ getErrorMessage(error, t('Unable to load lesson ratings')) }}</p>
    <p v-else-if="!lessons.length" class="mt-3 text-xs text-white/45 light:text-slate-500">{{ t('No lessons have been rated yet.') }}</p>

    <template v-else>
      <ul class="m-0 mt-4 flex list-none flex-col gap-2.5 p-0">
        <li
          v-for="lesson in visible"
          :key="lesson.lessonId"
          class="rounded-xl border p-3.5"
          :class="lesson.needsAttention
            ? 'border-amber-400/25 bg-amber-400/5 light:border-amber-200 light:bg-amber-50/60'
            : 'border-white/8 bg-white/3 light:border-slate-200 light:bg-slate-50'"
        >
          <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ lesson.title }}</p>
              <p class="mt-0.5 truncate text-[11px] text-white/40 light:text-slate-500">{{ lesson.sectionTitle }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-3 text-xs tabular-nums">
              <span class="inline-flex items-center gap-1 text-emerald-300 light:text-emerald-700" :title="t('Helpful')">
                <ThumbsUp :size="13" aria-hidden="true" /><span class="sr-only">{{ t('Helpful') }}:</span> {{ lesson.helpful }}
              </span>
              <span class="inline-flex items-center gap-1 text-rose-300 light:text-rose-700" :title="t('Not helpful')">
                <ThumbsDown :size="13" aria-hidden="true" /><span class="sr-only">{{ t('Not helpful') }}:</span> {{ lesson.notHelpful }}
              </span>
              <span
                v-if="lesson.needsAttention"
                class="rounded-full bg-amber-400/15 px-2 py-px text-[11px] font-semibold text-amber-300 light:bg-amber-100 light:text-amber-800"
              >{{ t('Needs attention') }}</span>
            </div>
          </div>

          <div class="mt-2.5 flex items-center gap-2.5">
            <div
              class="h-1.5 flex-1 overflow-hidden rounded-full bg-rose-400/25 light:bg-rose-100"
              role="img"
              :aria-label="t('{percent}% found it helpful', { percent: lesson.helpfulPercent })"
            >
              <div class="h-full rounded-full bg-emerald-400 light:bg-emerald-500" :style="{ width: `${lesson.helpfulPercent}%` }" />
            </div>
            <span class="w-24 shrink-0 text-right text-[11px] text-white/50 tabular-nums light:text-slate-500">
              {{ t('{percent}% helpful', { percent: lesson.helpfulPercent }) }}
            </span>
          </div>

          <div v-if="reasonEntries(lesson).length" class="mt-2.5 flex flex-wrap gap-1.5">
            <span
              v-for="[reason, count] in reasonEntries(lesson)"
              :key="reason"
              class="rounded-full border border-white/10 bg-white/5 px-2 py-px text-[11px] text-white/65 light:border-slate-200 light:bg-white light:text-slate-600"
            >{{ t(reasonLabel(reason)) }} · {{ count }}</span>
          </div>

          <ul v-if="lesson.recentComments.length" class="m-0 mt-2.5 flex list-none flex-col gap-1 p-0">
            <li
              v-for="(comment, index) in lesson.recentComments"
              :key="index"
              class="border-l-2 border-white/15 pl-2.5 text-xs text-white/60 italic light:border-slate-300 light:text-slate-600"
            >“{{ comment }}”</li>
          </ul>
        </li>
      </ul>

      <button
        v-if="lessons.length > PREVIEW"
        type="button"
        :class="neutralAction"
        class="mt-3"
        :aria-expanded="showAll"
        @click="showAll = !showAll"
      >
        {{ showAll ? t('Show fewer') : t('Show all {count} lessons', { count: lessons.length }) }}
      </button>
    </template>
  </section>
</template>

<script setup lang="ts">
import { AlertTriangle, ThumbsDown, ThumbsUp } from 'lucide-vue-next'
import { LESSON_RATING_REASONS, type LessonRatingReason, type LessonRatingSummary } from '~/types/lessonRating'
import { useLessonRatings } from '~/composables/useLessonRatings'
import { getErrorMessage } from '~/utils/apiError'
import { cardClass, neutralAction, sectionTitle } from '~/utils/ui'

/** Course staff see which lessons learners found unhelpful, and why. */
const props = defineProps<{ slug: string }>()

const PREVIEW = 5

const { t } = useT()
const uid = `lesson-ratings-${useId()}`
const { fetchSummary } = useLessonRatings()

const { data, pending, error } = await useAsyncData(
  () => `lesson-ratings-${props.slug}`,
  () => fetchSummary(props.slug),
  { server: false, watch: [() => props.slug] },
)

const lessons = computed<LessonRatingSummary[]>(() => data.value ?? [])
const flagged = computed(() => lessons.value.filter(lesson => lesson.needsAttention).length)
const showAll = ref(false)
const visible = computed(() => (showAll.value ? lessons.value : lessons.value.slice(0, PREVIEW)))

function reasonEntries(lesson: LessonRatingSummary) {
  return Object.entries(lesson.reasons) as [LessonRatingReason, number][]
}

function reasonLabel(reason: LessonRatingReason) {
  return LESSON_RATING_REASONS.find(option => option.value === reason)?.label ?? reason
}
</script>
