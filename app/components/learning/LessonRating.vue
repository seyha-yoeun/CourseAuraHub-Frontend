<template>
  <div class="mt-4 border-t border-white/8 pt-4 light:border-slate-200">
    <div class="flex flex-wrap items-center gap-3">
      <p :id="`${uid}-question`" class="text-[13px] font-medium text-slate-200 light:text-slate-700">
        {{ t('Was this lesson helpful?') }}
      </p>
      <div class="flex items-center gap-1.5" role="group" :aria-labelledby="`${uid}-question`">
        <button
          type="button"
          :class="[thumbClass, rating?.helpful === true ? upActive : thumbIdle]"
          :aria-pressed="rating?.helpful === true"
          :aria-label="t('Helpful')"
          :disabled="busy || loading"
          @click="choose(true)"
        >
          <ThumbsUp :size="15" aria-hidden="true" />
          <span class="hidden sm:inline">{{ t('Yes') }}</span>
        </button>
        <button
          type="button"
          :class="[thumbClass, rating?.helpful === false ? downActive : thumbIdle]"
          :aria-pressed="rating?.helpful === false"
          :aria-label="t('Not helpful')"
          :disabled="busy || loading"
          @click="choose(false)"
        >
          <ThumbsDown :size="15" aria-hidden="true" />
          <span class="hidden sm:inline">{{ t('No') }}</span>
        </button>
      </div>
      <p v-if="rating && !detailsOpen" class="text-xs text-white/45 light:text-slate-500" aria-live="polite">
        {{ t('Thanks for the feedback.') }}
        <button
          v-if="rating.helpful === false"
          type="button"
          class="cursor-pointer font-semibold text-brand-300 underline-offset-2 hover:underline light:text-brand-700"
          @click="openDetails"
        >
          {{ rating.reason || rating.comment ? t('Edit what went wrong') : t('Tell us what went wrong') }}
        </button>
      </p>
    </div>

    <!-- What went wrong: optional, the thumbs down is already saved -->
    <form v-if="detailsOpen" class="mt-3 flex flex-col gap-3 rounded-xl border border-white/8 bg-white/3 p-3.5 light:border-slate-200 light:bg-slate-50" @submit.prevent="saveDetails">
      <fieldset class="m-0 border-0 p-0">
        <legend class="mb-2 text-xs font-semibold text-white/60 light:text-slate-600">{{ t('What went wrong? (optional)') }}</legend>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="option in LESSON_RATING_REASONS"
            :key="option.value"
            type="button"
            class="cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors"
            :class="reason === option.value
              ? 'border-brand-400/50 bg-brand-500/20 text-brand-200 light:border-brand-300 light:bg-brand-50 light:text-brand-800'
              : 'border-white/10 bg-white/4 text-white/65 hover:text-white light:border-slate-200 light:bg-white light:text-slate-600 light:hover:text-slate-900'"
            :aria-pressed="reason === option.value"
            @click="reason = reason === option.value ? null : option.value"
          >
            {{ t(option.label) }}
          </button>
        </div>
      </fieldset>
      <label class="block">
        <span class="sr-only">{{ t('Anything else the instructor should know?') }}</span>
        <textarea
          v-model="comment"
          rows="2"
          maxlength="500"
          :placeholder="t('Anything else the instructor should know?')"
          :class="inputClass"
          class="resize-y"
        />
        <span class="mt-1 block text-right text-[11px] text-white/35 tabular-nums light:text-slate-400">{{ comment.length }}/500</span>
      </label>
      <p class="-mt-2 text-[11px] text-white/40 light:text-slate-500">{{ t('The instructor sees your reason and comment, but not your name.') }}</p>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" :class="neutralAction" :disabled="busy" @click="detailsOpen = false">{{ t('Skip') }}</button>
        <button type="submit" :class="primaryAction" :disabled="busy">
          <Loader2 v-if="busy" :size="13" class="animate-spin" aria-hidden="true" />
          {{ t('Send') }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { Loader2, ThumbsDown, ThumbsUp } from 'lucide-vue-next'
import { LESSON_RATING_REASONS, type LessonRating, type LessonRatingReason } from '~/types/lessonRating'
import { useAppToast } from '~/composables/useAppToast'
import { useLessonRatings } from '~/composables/useLessonRatings'
import { getErrorMessage } from '~/utils/apiError'
import { inputClass, neutralAction, primaryAction } from '~/utils/ui'

/**
 * "Was this lesson helpful?" for enrolled learners. One click saves the thumbs; a thumbs down then offers an
 * optional reason and comment. Clicking the chosen thumb again takes the rating back.
 */
const props = defineProps<{ lessonId: number }>()

const { t } = useT()
const toast = useAppToast()
const uid = `lesson-rating-${useId()}`
const { fetchMine, rate, removeRating } = useLessonRatings()

const rating = ref<LessonRating | null>(null)
const loading = ref(true)
const busy = ref(false)
const detailsOpen = ref(false)
const reason = ref<LessonRatingReason | null>(null)
const comment = ref('')

const thumbClass = 'inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60'
const thumbIdle = 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white light:border-slate-200 light:bg-white light:text-slate-600 light:hover:bg-slate-50'
const upActive = 'border-emerald-400/40 bg-emerald-400/15 text-emerald-300 light:border-emerald-300 light:bg-emerald-50 light:text-emerald-700'
const downActive = 'border-rose-400/40 bg-rose-400/15 text-rose-300 light:border-rose-300 light:bg-rose-50 light:text-rose-700'

onMounted(async () => {
  try {
    rating.value = await fetchMine(props.lessonId)
  } catch {
    // Rating is optional; the buttons still work if loading the old one failed
  } finally {
    loading.value = false
  }
})

async function choose(helpful: boolean) {
  if (busy.value) return
  const previous = rating.value
  busy.value = true
  try {
    if (previous?.helpful === helpful) {
      await removeRating(props.lessonId)
      rating.value = null
      detailsOpen.value = false
      return
    }
    rating.value = await rate(props.lessonId, { helpful })
    if (helpful) {
      detailsOpen.value = false
    } else {
      openDetails()
    }
  } catch (err) {
    rating.value = previous
    toast.error(t('Rating not saved'), getErrorMessage(err, t('Please try again.')))
  } finally {
    busy.value = false
  }
}

function openDetails() {
  reason.value = rating.value?.reason ?? null
  comment.value = rating.value?.comment ?? ''
  detailsOpen.value = true
}

async function saveDetails() {
  if (busy.value) return
  busy.value = true
  try {
    rating.value = await rate(props.lessonId, {
      helpful: false,
      reason: reason.value,
      comment: comment.value.trim() || null,
    })
    detailsOpen.value = false
    toast.success(t('Thanks for the feedback'), t('It helps the instructor improve this lesson.'))
  } catch (err) {
    toast.error(t('Rating not saved'), getErrorMessage(err, t('Please try again.')))
  } finally {
    busy.value = false
  }
}
</script>
