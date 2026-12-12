<template>
  <section class="rounded-[20px] border border-white/10 bg-white/5 p-5 sm:p-6 light:border-slate-200 light:bg-white">
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4 light:border-slate-200">
      <div>
        <h2 class="flex items-center gap-2 text-base font-bold text-slate-100 light:text-slate-900">
          <Dumbbell :size="18" class="text-brand-400" /> {{ t('Practice round') }}
        </h2>
        <p class="mt-1 text-xs text-white/45 light:text-slate-500">
          {{ t('Not graded and nothing is recorded, so practise as often as you like.') }}
        </p>
      </div>
      <div v-if="lengthOptions.length > 1" class="w-44">
        <AppDropdown
          :model-value="round?.questions.length ?? ''"
          :options="lengthOptions"
          size="sm"
          :disabled="drawing || checking"
          :aria-label="t('Questions per round')"
          @update:model-value="value => changeLength(Number(value))"
        />
      </div>
    </div>

    <div v-if="drawing && !round" class="mt-4 h-40 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />

    <p v-else-if="loadError" class="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/8 px-4 py-3 text-xs text-rose-300 light:border-rose-200 light:bg-rose-50 light:text-rose-700">
      {{ loadError }}
    </p>

    <template v-else-if="round">
      <div
        v-if="result"
        class="mt-4 rounded-xl border border-brand-500/30 bg-brand-500/10 px-4 py-3 text-slate-100 light:border-brand-200 light:bg-brand-50 light:text-slate-900"
        role="status"
      >
        <p class="text-sm font-bold">
          {{ t('{correct} of {total} correct ({score}%)', { correct: result.correctCount, total: result.totalCount, score: result.scorePercent }) }}
        </p>
        <p class="mt-0.5 text-xs text-white/60 light:text-slate-600">
          {{ result.revealsAnswers ? t('The right answers are marked below.') : t('Pass the quiz to see the right answers here.') }}
        </p>
      </div>

      <ol class="m-0 mt-4 flex list-none flex-col gap-5 p-0" :class="{ 'opacity-60': drawing }">
        <li v-for="(question, index) in round.questions" :key="question.id">
          <fieldset class="m-0 border-0 p-0">
            <legend class="p-0 text-[13px] font-semibold text-slate-100 light:text-slate-900">
              {{ index + 1 }}. {{ question.prompt }}
              <span
                v-if="resultFor(question.id)"
                class="ml-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 align-middle text-[11px] font-semibold"
                :class="resultFor(question.id)?.correct
                  ? 'bg-emerald-500/15 text-emerald-300 light:bg-emerald-50 light:text-emerald-700'
                  : 'bg-rose-500/15 text-rose-300 light:bg-rose-50 light:text-rose-700'"
              >
                <Check v-if="resultFor(question.id)?.correct" :size="12" />
                <X v-else :size="12" />
                {{ resultFor(question.id)?.correct ? t('Correct') : t('Incorrect') }}
              </span>
            </legend>
            <div class="mt-2.5 flex flex-col gap-2">
              <label
                v-for="option in question.options"
                :key="option.id"
                class="flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] transition-colors"
                :class="[optionClass(question.id, option.id), result ? 'cursor-default' : 'cursor-pointer']"
              >
                <input
                  v-model="answers[question.id]"
                  type="radio"
                  class="mt-0.5 size-4 accent-brand-500"
                  :name="`practice-${question.id}`"
                  :value="option.id"
                  :disabled="Boolean(result) || checking || drawing"
                >
                <span>{{ option.text }}</span>
              </label>
            </div>
            <p v-if="resultFor(question.id)?.explanation" class="mt-2 text-xs text-white/55 light:text-slate-600">
              {{ resultFor(question.id)?.explanation }}
            </p>
          </fieldset>
        </li>
      </ol>
    </template>

    <div class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4 light:border-slate-200">
      <p class="text-xs text-white/45 light:text-slate-500">
        <template v-if="round">{{ t('{answered} of {total} answered', { answered: answeredCount, total: round.questions.length }) }}</template>
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 hover:text-white light:border-slate-200 light:bg-slate-100 light:text-slate-700"
          @click="emit('close')"
        >
          <ArrowLeft :size="14" /> {{ t('Back to quiz') }}
        </button>
        <button
          v-if="result || loadError"
          type="button"
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-brand-500/40 bg-brand-500 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="drawing"
          @click="draw()"
        >
          <Loader2 v-if="drawing" :size="14" class="animate-spin" />
          <RotateCcw v-else :size="14" />
          {{ t('New round') }}
        </button>
        <button
          v-else-if="round"
          type="button"
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-brand-500/40 bg-brand-500 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="checking || drawing || answeredCount < round.questions.length"
          @click="check"
        >
          <Loader2 v-if="checking" :size="14" class="animate-spin" />
          {{ t('Check answers') }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ArrowLeft, Check, Dumbbell, Loader2, RotateCcw, X } from 'lucide-vue-next'
import type { QuizPracticeResult, QuizPracticeRound } from '~/types'
import AppDropdown from '~/components/shared/AppDropdown.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useQuiz } from '~/composables/useQuiz'
import { getErrorMessage } from '~/utils/apiError'

// Ungraded rounds of a quiz: questions drawn at random, checked on the server, never recorded
const props = defineProps<{ lessonId: number }>()

const emit = defineEmits<{ close: [] }>()

const { t } = useT()
const toast = useAppToast()
const { practiceRound, checkPractice } = useQuiz()

const round = ref<QuizPracticeRound | null>(null)
const answers = ref<Record<number, number>>({})
const result = ref<QuizPracticeResult | null>(null)
const drawing = ref(false)
const checking = ref(false)
const loadError = ref('')
// Questions per round the learner picked; undefined lets the server use the quiz's own number
const length = ref<number | undefined>(undefined)

const answeredCount = computed(() => round.value?.questions.filter(question => answers.value[question.id] !== undefined).length ?? 0)

// A few round lengths up to the whole pool, plus the length of the round on screen
const lengthOptions = computed(() => {
  const pool = round.value?.poolSize ?? 0
  if (pool < 2) return []
  const sizes = new Set([5, 10, 20].filter(size => size < pool))
  if (round.value) sizes.add(round.value.questions.length)
  sizes.add(pool)
  return [...sizes].sort((a, b) => a - b).map(size => ({
    value: size,
    label: size === pool ? t('All {count} questions', { count: pool }) : t('{count} questions', { count: size })
  }))
})

function resultFor(questionId: number) {
  return result.value?.questions.find(question => question.questionId === questionId)
}

function optionClass(questionId: number, optionId: number) {
  const checked = resultFor(questionId)
  const chosen = answers.value[questionId] === optionId
  // Before passing, only the learner's own right answers are shown as right
  if (checked && (checked.correctOptionId === optionId || (chosen && checked.correct))) {
    return 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200 light:border-emerald-300 light:bg-emerald-50 light:text-emerald-800'
  }
  if (checked && chosen) {
    return 'border-rose-400/40 bg-rose-500/10 text-rose-200 light:border-rose-300 light:bg-rose-50 light:text-rose-800'
  }
  if (chosen) {
    return 'border-brand-500/50 bg-brand-500/12 text-slate-100 light:border-brand-300 light:bg-brand-50 light:text-slate-900'
  }
  return 'border-white/8 bg-white/3 text-white/75 hover:border-white/15 light:border-slate-200 light:bg-white light:text-slate-700'
}

async function draw() {
  drawing.value = true
  try {
    round.value = await practiceRound(props.lessonId, length.value)
    answers.value = {}
    result.value = null
    loadError.value = ''
  } catch (err) {
    const message = getErrorMessage(err, t('Unable to start a practice round'))
    // Keep the last round on screen if there is one; otherwise say why there's nothing to practise
    if (round.value) {
      toast.error(t('Practice round not started'), message)
    } else {
      loadError.value = message
    }
  } finally {
    drawing.value = false
  }
}

function changeLength(size: number) {
  if (!size || size === round.value?.questions.length) return
  length.value = size
  draw()
}

async function check() {
  checking.value = true
  try {
    result.value = await checkPractice(props.lessonId, answers.value)
  } catch (err) {
    toast.error(t('Answers not checked'), getErrorMessage(err, t('Please try again.')))
  } finally {
    checking.value = false
  }
}

onMounted(draw)
</script>
