<template>
  <div v-if="pending" class="h-64 animate-pulse rounded-[20px] bg-white/5 light:bg-slate-100" />

  <p v-else-if="loadError" class="rounded-2xl border border-rose-500/25 bg-rose-500/8 px-5 py-6 text-center text-[13px] text-rose-300 light:border-rose-200 light:bg-rose-50 light:text-rose-700">
    {{ loadError }}
  </p>

  <QuizPractice v-else-if="practising" :lesson-id="lessonId" @close="practising = false" />

  <!-- Timed, pooled or shuffled quizzes draw their questions when the learner starts -->
  <section v-else-if="quiz && showStartScreen" class="rounded-[20px] border border-white/10 bg-white/5 p-5 sm:p-6 light:border-slate-200 light:bg-white">
    <h2 class="flex items-center gap-2 text-base font-bold text-slate-100 light:text-slate-900">
      <HelpCircle :size="18" class="text-brand-400" /> {{ t('Quiz') }}
    </h2>
    <ul class="m-0 mt-3 flex list-none flex-col gap-1.5 p-0 text-xs text-white/60 light:text-slate-600">
      <li>{{ t('Pass mark {percent}%', { percent: quiz.passPercent }) }}</li>
      <li v-if="quiz.rules?.questionsPerAttempt">{{ t('{count} questions drawn at random for each attempt', { count: quiz.rules.questionsPerAttempt }) }}</li>
      <li v-if="quiz.rules?.timeLimitMinutes">{{ t('{minutes} minutes to finish once you start. Unanswered questions count as wrong.', { minutes: quiz.rules.timeLimitMinutes }) }}</li>
      <li v-if="quiz.rules?.shuffle">{{ t('Questions and answers are shuffled for each attempt') }}</li>
      <li v-if="attemptsRemaining !== null">{{ t('{count} attempts left', { count: attemptsRemaining }) }}</li>
      <li v-if="quiz.bestScore !== null">{{ t('Best score {score}%', { score: quiz.bestScore }) }}</li>
      <li v-if="quiz.rules?.practice === 'after_pass' && !quiz.passed">{{ t('Pass it once to unlock unlimited practice rounds') }}</li>
    </ul>
    <p v-if="blockedReason" class="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300 light:border-amber-200 light:bg-amber-50 light:text-amber-700">
      {{ blockedReason }}
    </p>
    <div v-if="!blockedReason || canPractise" class="mt-4 flex flex-wrap items-center gap-2">
      <button v-if="!blockedReason" type="button" class="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-brand-500/40 bg-brand-500 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60" :disabled="starting" @click="start">
        <Loader2 v-if="starting" :size="14" class="animate-spin" />
        <PlayCircle v-else :size="14" />
        {{ quiz.attempts ? t('Start a new attempt') : t('Start quiz') }}
      </button>
      <button v-if="canPractise" type="button" :class="practiceButtonClass" @click="practising = true">
        <Dumbbell :size="14" /> {{ t('Practice round') }}
      </button>
    </div>
  </section>

  <section v-else-if="quiz?.questions.length" class="rounded-[20px] border border-white/10 bg-white/5 p-5 sm:p-6 light:border-slate-200 light:bg-white">
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4 light:border-slate-200">
      <div>
        <h2 class="flex items-center gap-2 text-base font-bold text-slate-100 light:text-slate-900">
          <HelpCircle :size="18" class="text-brand-400" /> {{ t('Quiz') }}
        </h2>
        <p class="mt-1 text-xs text-white/45 light:text-slate-500">
          {{ t('{count} questions · Pass mark {percent}%', { count: quiz.questions.length, percent: quiz.passPercent }) }}
        </p>
      </div>
      <div class="flex flex-col items-end gap-1 text-xs text-white/50 light:text-slate-500">
        <p
          v-if="secondsLeft !== null && !result"
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[13px] font-bold"
          :class="secondsLeft <= 60 ? 'bg-rose-500/15 text-rose-300 light:bg-rose-50 light:text-rose-700' : 'bg-white/6 text-slate-100 light:bg-slate-100 light:text-slate-900'"
          role="timer"
          :aria-label="t('Time left')"
        >
          <Timer :size="14" /> {{ formatCountdown(secondsLeft) }}
        </p>
        <p v-if="quiz.bestScore !== null">{{ t('Best score {score}%', { score: quiz.bestScore }) }}</p>
        <p v-if="attemptsRemaining !== null">{{ t('{count} attempts left', { count: attemptsRemaining }) }}</p>
      </div>
    </div>

    <!-- Result -->
    <div
      v-if="result"
      class="mt-4 rounded-xl border px-4 py-3"
      :class="result.passed
        ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300 light:border-emerald-200 light:bg-emerald-50 light:text-emerald-700'
        : 'border-amber-400/30 bg-amber-500/10 text-amber-300 light:border-amber-200 light:bg-amber-50 light:text-amber-700'"
      role="status"
    >
      <p class="text-sm font-bold">
        {{ result.passed ? t('Passed with {score}%', { score: result.scorePercent }) : t('You scored {score}%', { score: result.scorePercent }) }}
      </p>
      <p class="mt-0.5 text-xs">
        {{ result.passed
          ? t('{correct} of {total} correct. This lesson is complete.', { correct: result.correctCount, total: result.totalCount })
          : t('{correct} of {total} correct. You need {percent}% to pass, so try again.', { correct: result.correctCount, total: result.totalCount, percent: result.passPercent }) }}
      </p>
    </div>

    <ol class="m-0 mt-4 flex list-none flex-col gap-5 p-0">
      <li v-for="(question, index) in quiz.questions" :key="question.id">
        <fieldset class="m-0 border-0 p-0">
          <legend class="p-0 text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ index + 1 }}. {{ question.prompt }}</legend>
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
                :name="`question-${question.id}`"
                :value="option.id"
                :disabled="Boolean(result) || submitting"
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

    <div class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4 light:border-slate-200">
      <p class="text-xs text-white/45 light:text-slate-500">
        {{ t('{answered} of {total} answered', { answered: answeredCount, total: quiz.questions.length }) }}
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <button v-if="canPractise" type="button" :class="practiceButtonClass" @click="practising = true">
          <Dumbbell :size="14" /> {{ t('Practice round') }}
        </button>
        <p v-if="result && blockedReason" class="text-xs text-amber-300 light:text-amber-700">{{ blockedReason }}</p>
        <button
          v-else-if="result"
          type="button"
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 hover:text-white light:border-slate-200 light:bg-slate-100 light:text-slate-700"
          @click="retake"
        >
          <RotateCcw :size="14" /> {{ t('Try again') }}
        </button>
        <button
          v-else
          type="button"
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-brand-500/40 bg-brand-500 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="submitting || (!timed && answeredCount < quiz.questions.length)"
          @click="submit"
        >
          <Loader2 v-if="submitting" :size="14" class="animate-spin" />
          {{ t('Submit answers') }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Dumbbell, HelpCircle, Loader2, PlayCircle, RotateCcw, Timer } from 'lucide-vue-next'
import type { LessonProgressResult, Quiz, QuizResult } from '~/types'
import QuizPractice from '~/components/learning/QuizPractice.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useQuiz } from '~/composables/useQuiz'
import { getErrorMessage } from '~/utils/apiError'
import { formatDateTime } from '~/utils/dateTime'

const props = defineProps<{ lessonId: number }>()

const emit = defineEmits<{
  // True when this quiz has questions to answer, false when it should fall back to its link
  ready: [graded: boolean]
  passed: [progress: LessonProgressResult]
}>()

const { t } = useT()
const toast = useAppToast()
const { fetchQuiz, startQuiz, submitQuiz } = useQuiz()

const quiz = ref<Quiz | null>(null)
const pending = ref(true)
const loadError = ref('')
const answers = ref<Record<number, number>>({})
const result = ref<QuizResult | null>(null)
const submitting = ref(false)
const starting = ref(false)
// Attempt limits, refreshed after each submission without replacing the questions on screen
const attemptsRemaining = ref<number | null>(null)
const nextAttemptAt = ref<string | null>(null)
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | null = null
// Ungraded practice rounds, shown in place of the quiz while open
const practising = ref(false)
const practiceAvailable = ref(false)
const practiceButtonClass = 'inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 hover:text-white light:border-slate-200 light:bg-slate-100 light:text-slate-700'

const showStartScreen = computed(() => Boolean(quiz.value?.startRequired && !quiz.value.questions.length && !result.value))
// The server refuses practice beside a started attempt that hasn't been handed in
const attemptInProgress = computed(() => Boolean(quiz.value?.startRequired && quiz.value.questions.length && !result.value))
const canPractise = computed(() => practiceAvailable.value && !attemptInProgress.value)
const timed = computed(() => Boolean(quiz.value?.expiresAt))
const secondsLeft = computed(() => {
  const deadline = quiz.value?.expiresAt
  return deadline ? Math.max(0, Math.floor((new Date(deadline).getTime() - now.value) / 1000)) : null
})

// Why another attempt can't start yet, if it can't
const blockedReason = computed(() => {
  if (attemptsRemaining.value === 0) return t('You have no attempts left. Ask your instructor if you need another one.')
  if (nextAttemptAt.value && new Date(nextAttemptAt.value).getTime() > now.value) {
    return t('You can try again at {time}.', { time: formatDateTime(nextAttemptAt.value) })
  }
  return ''
})

function applyLimits(value: Quiz) {
  attemptsRemaining.value = value.attemptsRemaining ?? null
  nextAttemptAt.value = value.nextAttemptAt ?? null
  // Passing can open practice, so this follows each refresh too
  practiceAvailable.value = value.practiceAvailable ?? false
}

function formatCountdown(total: number) {
  const minutes = Math.floor(total / 60)
  return `${minutes}:${String(total % 60).padStart(2, '0')}`
}

const answeredCount = computed(() => quiz.value?.questions.filter(question => answers.value[question.id] !== undefined).length ?? 0)

function resultFor(questionId: number) {
  return result.value?.questions.find(question => question.questionId === questionId)
}

function optionClass(questionId: number, optionId: number) {
  const graded = resultFor(questionId)
  const chosen = answers.value[questionId] === optionId
  if (graded?.correctOptionId === optionId) {
    return 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200 light:border-emerald-300 light:bg-emerald-50 light:text-emerald-800'
  }
  if (graded && chosen && !graded.correct) {
    return 'border-rose-400/40 bg-rose-500/10 text-rose-200 light:border-rose-300 light:bg-rose-50 light:text-rose-800'
  }
  if (chosen) {
    return 'border-brand-500/50 bg-brand-500/12 text-slate-100 light:border-brand-300 light:bg-brand-50 light:text-slate-900'
  }
  return 'border-white/8 bg-white/3 text-white/75 hover:border-white/15 light:border-slate-200 light:bg-white light:text-slate-700'
}

async function submit() {
  submitting.value = true
  try {
    const outcome = await submitQuiz(props.lessonId, answers.value)
    result.value = outcome
    if (quiz.value) {
      quiz.value.attempts += 1
      quiz.value.bestScore = Math.max(quiz.value.bestScore ?? 0, outcome.scorePercent)
      quiz.value.passed = quiz.value.passed || outcome.passed
      // The attempt is over, so its clock stops
      quiz.value.expiresAt = null
    }
    if (outcome.progress) emit('passed', outcome.progress)
    // Refresh attempts left and any cooldown, keeping the graded questions on screen
    fetchQuiz(props.lessonId).then(applyLimits).catch(() => {})
  } catch (err) {
    toast.error(t('Quiz not submitted'), getErrorMessage(err, t('Please try again.')))
  } finally {
    submitting.value = false
  }
}

async function start() {
  starting.value = true
  try {
    quiz.value = await startQuiz(props.lessonId)
    applyLimits(quiz.value)
    answers.value = {}
  } catch (err) {
    toast.error(t('Quiz not started'), getErrorMessage(err, t('Please try again.')))
    await load()
  } finally {
    starting.value = false
  }
}

async function retake() {
  result.value = null
  answers.value = {}
  // A started quiz needs a fresh attempt; the reload brings back its start screen
  if (quiz.value?.rules && (quiz.value.rules.timeLimitMinutes || quiz.value.rules.questionsPerAttempt || quiz.value.rules.shuffle)) {
    await load()
  }
}

async function load() {
  try {
    quiz.value = await fetchQuiz(props.lessonId)
    applyLimits(quiz.value)
    loadError.value = ''
    return quiz.value
  } catch (err) {
    loadError.value = getErrorMessage(err, t('Unable to load this quiz'))
    return null
  }
}

// Time's up: hand in what was answered; the server also scores late submissions as zero
watch(secondsLeft, (left) => {
  if (left === 0 && !result.value && !submitting.value && quiz.value?.questions.length) {
    submit()
  }
})

onMounted(async () => {
  const loaded = await load()
  emit('ready', loaded ? loaded.questions.length > 0 || Boolean(loaded.startRequired) : true)
  pending.value = false
  clock = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  if (clock) clearInterval(clock)
})
</script>
