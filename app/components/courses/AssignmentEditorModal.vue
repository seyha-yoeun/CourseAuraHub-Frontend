<template>
  <Teleport to="body">
    <div v-if="lesson" class="fixed inset-0 z-100 flex items-center justify-center bg-[#060b09]/82 p-4 backdrop-blur-xl" @click.self="$emit('close')">
      <form ref="dialogRef" class="max-h-[90dvh] w-full max-w-140 overflow-y-auto overscroll-contain rounded-[20px] border border-brand-500/25 bg-[#101814] p-5 focus:outline-none light:border-brand-500/30 light:bg-white" role="dialog" aria-modal="true" aria-labelledby="assignment-title" tabindex="-1" @submit.prevent="save">
        <h2 id="assignment-title" class="text-lg font-bold text-slate-50 light:text-slate-900">{{ t('Assignment') }}</h2>
        <p class="mt-0.5 truncate text-xs text-white/45 light:text-slate-500">{{ lesson.title }}</p>

        <div class="mt-4 flex flex-col gap-3">
          <div class="flex flex-col gap-1.5">
            <label class="text-[11px] font-semibold tracking-wider text-white/60 uppercase light:text-slate-600" for="assignment-instructions">{{ t('Instructions') }}</label>
            <textarea id="assignment-instructions" v-model="form.instructions" rows="5" required maxlength="5000" class="w-full rounded-[10px] border border-white/10 bg-white/4 px-3.5 py-2.5 text-[13px] text-slate-100 outline-none transition-all duration-200 placeholder:text-white/30 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 light:border-slate-300 light:bg-white light:text-slate-900 light:placeholder:text-slate-400" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-[11px] font-semibold tracking-wider text-white/60 uppercase light:text-slate-600" for="assignment-pass">{{ t('Pass Score (0 to 100)') }}</label>
            <input id="assignment-pass" v-model.number="form.passScore" type="number" min="0" max="100" required class="w-full rounded-[10px] border border-white/10 bg-white/4 px-3.5 py-2.5 text-[13px] text-slate-100 outline-none transition-all duration-200 placeholder:text-white/30 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 light:border-slate-300 light:bg-white light:text-slate-900 light:placeholder:text-slate-400">
          </div>
          <label class="flex items-center gap-2 text-[13px] text-slate-100 light:text-slate-900">
            <input v-model="form.required" type="checkbox" class="size-4 accent-brand-600">
            {{ t('Learners must pass this to complete the lesson') }}
          </label>

          <fieldset class="flex flex-col gap-2.5 border-t border-white/8 pt-3 light:border-slate-200">
            <legend class="sr-only">{{ t('Rubric') }}</legend>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[13px] font-semibold text-slate-100 light:text-slate-900" aria-hidden="true">{{ t('Rubric') }}</span>
              <span v-if="criteria.length" class="text-xs text-white/45 light:text-slate-500">{{ t('{points} points in total', { points: totalPoints }) }}</span>
            </div>
            <p class="text-xs text-white/45 light:text-slate-500">{{ t('Optional. Give points for each criterion, and the score out of 100 is worked out for you.') }}</p>

            <div v-for="(criterion, index) in criteria" :key="criterion.key" class="flex flex-col gap-2 rounded-xl border border-white/8 bg-white/3 p-3 light:border-slate-200 light:bg-slate-50">
              <div class="flex items-start gap-2">
                <input v-model="criterion.title" type="text" required maxlength="120" :placeholder="t('Criterion, e.g. Clear structure')" :aria-label="t('Criterion {number}', { number: index + 1 })" :class="inputClass" class="min-w-0 flex-1">
                <div class="w-20 shrink-0">
                  <input v-model.number="criterion.maxPoints" type="number" min="1" max="100" step="1" required :aria-label="t('Points for criterion {number}', { number: index + 1 })" :title="t('Points')" :class="inputClass">
                </div>
                <button type="button" :class="dangerAction" class="shrink-0 self-center" :aria-label="t('Remove criterion {number}', { number: index + 1 })" @click="criteria.splice(index, 1)"><Trash2 :size="14" aria-hidden="true" /></button>
              </div>
              <textarea v-model="criterion.description" rows="2" maxlength="500" :placeholder="t('What earns full points (optional)')" :aria-label="t('Description of criterion {number}', { number: index + 1 })" :class="inputClass" />
            </div>

            <p v-if="hasDuplicates" class="text-xs text-rose-400 light:text-rose-600" role="alert">{{ t('Each criterion needs its own name.') }}</p>
            <button v-if="criteria.length < MAX_CRITERIA" type="button" :class="neutralAction" class="self-start" @click="addCriterion()">{{ t('Add criterion') }}</button>
          </fieldset>
        </div>

        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <button v-if="exists" type="button" class="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 light:border-rose-200 light:bg-rose-50 light:text-rose-600 mr-auto" :disabled="working" @click="remove">{{ t('Remove') }}</button>
          <button type="button" class="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 border-white/10 bg-white/5 text-white/75 hover:bg-white/9 hover:text-white light:border-slate-200 light:bg-slate-100 light:text-slate-700" @click="$emit('close')">{{ t('Cancel') }}</button>
          <button type="submit" class="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 border-brand-500/40 bg-brand-500 text-white hover:bg-brand-600" :disabled="working || loading || loadFailed || hasDuplicates || !form.instructions.trim()">{{ t('Save') }}</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import type { Lesson, RubricCriterion } from '~/types'
import { useAppToast } from '~/composables/useAppToast'
import { useLessonTools } from '~/composables/useLessonTools'
import { getErrorMessage } from '~/utils/apiError'
import { dangerAction, inputClass, neutralAction } from '~/utils/ui'

const { t } = useT()

const props = defineProps<{ lesson: Lesson | null }>()
const emit = defineEmits<{ close: [] }>()

const { fetchAssignmentForStaff, saveAssignment, removeAssignment } = useLessonTools()
const toast = useAppToast()

const MAX_CRITERIA = 20

const form = reactive({ instructions: '', passScore: 50, required: false })
const criteria = ref<{ key: number, title: string, description: string, maxPoints: number }[]>([])
let nextKey = 0
const exists = ref(false)
const loading = ref(false)
const working = ref(false)
// Saving over an assignment that didn't load would wipe it
const loadFailed = ref(false)

const dialogRef = ref<HTMLElement | null>(null)
useModalA11y({ isOpen: () => props.lesson !== null, dialogRef, onClose: () => emit('close') })

const totalPoints = computed(() => criteria.value.reduce((sum, criterion) => sum + (Number(criterion.maxPoints) || 0), 0))
const hasDuplicates = computed(() => {
  const titles = criteria.value.map(criterion => criterion.title.trim().toLowerCase()).filter(Boolean)
  return new Set(titles).size !== titles.length
})

function addCriterion(criterion?: RubricCriterion) {
  criteria.value.push({
    key: nextKey++,
    title: criterion?.title ?? '',
    description: criterion?.description ?? '',
    maxPoints: criterion?.maxPoints ?? 10
  })
}

watch(() => props.lesson?.id, async (id) => {
  form.instructions = ''
  form.passScore = 50
  form.required = false
  criteria.value = []
  exists.value = false
  loadFailed.value = false
  if (id === undefined) return

  loading.value = true
  try {
    const assignment = await fetchAssignmentForStaff(id)
    if (assignment) {
      form.instructions = assignment.instructions
      form.passScore = assignment.passScore
      form.required = assignment.required
      assignment.rubric?.forEach(addCriterion)
      exists.value = true
    }
  } catch (err) {
    loadFailed.value = true
    toast.error(t('Assignment Not Loaded'), getErrorMessage(err, t('Unable to load this assignment')))
  } finally {
    loading.value = false
  }
})

async function save() {
  if (!props.lesson) return
  working.value = true
  try {
    await saveAssignment(props.lesson.id, {
      ...form,
      instructions: form.instructions.trim(),
      rubric: criteria.value.map(({ title, description, maxPoints }) => ({
        title: title.trim(),
        description: description.trim(),
        maxPoints: Number(maxPoints)
      }))
    })
    toast.success(t('Assignment Saved'))
    emit('close')
  } catch (err) {
    toast.error(t('Assignment Not Saved'), getErrorMessage(err, t('Unable to save this assignment')))
  } finally {
    working.value = false
  }
}

async function remove() {
  if (!props.lesson) return
  working.value = true
  try {
    await removeAssignment(props.lesson.id)
    toast.success(t('Assignment Removed'))
    emit('close')
  } catch (err) {
    toast.error(t('Assignment Not Removed'), getErrorMessage(err, t('Unable to remove this assignment')))
  } finally {
    working.value = false
  }
}
</script>
