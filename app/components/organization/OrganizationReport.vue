<template>
  <section :class="cardClass">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 :class="sectionTitle">{{ t('Training report') }}</h2>
        <p class="mt-0.5 text-xs text-white/45 light:text-slate-500">{{ t('Current members and the courses assigned to them.') }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <div v-if="teams.length" class="w-44">
          <AppDropdown v-model="team" :options="teamOptions" size="sm" :aria-label="t('Team to report on')" />
        </div>
        <button type="button" :class="neutralAction" :disabled="downloading || !data?.assignments" :title="t('One row per member and course')" @click="download">
          {{ downloading ? t('Preparing...') : t('Download CSV') }}
        </button>
      </div>
    </div>

    <div v-if="pending && !data" class="mt-4 h-32 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
    <p v-else-if="error || !data" class="mt-3 text-xs text-rose-400 light:text-rose-600">{{ getErrorMessage(error, t('Unable to load the report')) }}</p>
    <template v-else>
      <dl class="m-0 mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div v-for="figure in figures" :key="figure.label" class="rounded-xl border border-white/8 bg-white/3 p-3 light:border-slate-200 light:bg-slate-50">
          <dt class="text-[11px] font-semibold text-white/45 light:text-slate-500">{{ figure.label }}</dt>
          <dd class="m-0 mt-0.5 text-xl font-extrabold text-slate-50 light:text-slate-900">{{ figure.value }}</dd>
          <dd class="m-0 text-[11px] text-white/45 light:text-slate-500">{{ figure.note }}</dd>
        </div>
      </dl>

      <div v-if="data.courses.length" class="mt-4 overflow-x-auto">
        <table class="w-full min-w-160 border-collapse text-left text-[13px]">
          <thead>
            <tr :class="headRow">
              <th class="px-3 py-2 font-semibold">{{ t('Course') }}</th>
              <th class="px-3 py-2 font-semibold">{{ t('Average progress') }}</th>
              <th class="px-3 py-2 font-semibold">{{ t('Started') }}</th>
              <th class="px-3 py-2 font-semibold">{{ t('Completed') }}</th>
              <th class="px-3 py-2 font-semibold">{{ t('Overdue') }}</th>
              <th class="px-3 py-2 font-semibold">{{ t('Time learned (est.)') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/6 text-white/70 tabular-nums light:divide-slate-200 light:text-slate-600">
            <tr v-for="course in data.courses" :key="course.courseSlug">
              <td class="px-3 py-2 text-slate-100 light:text-slate-900">{{ course.courseTitle }}</td>
              <td class="px-3 py-2">
                <div v-if="course.assigned" class="w-36"><ProgressBar :value="course.averageProgress" /></div>
                <span v-else class="text-xs">{{ t('Not assigned yet') }}</span>
              </td>
              <td class="px-3 py-2">{{ course.started }}/{{ course.assigned }}</td>
              <td class="px-3 py-2">{{ course.completed }}/{{ course.assigned }}</td>
              <td class="px-3 py-2" :class="course.overdue ? 'font-semibold text-rose-400 light:text-rose-600' : ''">{{ course.overdue }}</td>
              <td class="px-3 py-2">{{ formatMinutes(course.minutesLearned) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import type { OrganizationTeam } from '~/types/organization'
import ProgressBar from '~/components/learning/ProgressBar.vue'
import AppDropdown from '~/components/shared/AppDropdown.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useOrganizations } from '~/composables/useOrganizations'
import { getErrorMessage } from '~/utils/apiError'
import { cardClass, headRow, neutralAction, sectionTitle } from '~/utils/ui'

/** Totals on an organization's assigned training, for its managers. */
const props = defineProps<{ slug: string, teams: OrganizationTeam[] }>()

const { t } = useT()
const toast = useAppToast()
const { fetchOrganizationAnalytics, downloadTrainingReport } = useOrganizations()

const team = ref<string | number>('all')
const teamId = computed(() => team.value === 'all' ? undefined : Number(team.value))
const teamOptions = computed(() => [{ value: 'all', label: t('Everyone') }, ...props.teams.map(item => ({ value: item.id, label: item.name }))])
// The chosen team was deleted
watch(() => props.teams, (teams) => {
  if (teamId.value && !teams.some(item => item.id === teamId.value)) team.value = 'all'
})

const { data, pending, error, refresh } = useAsyncData(
  () => `organization-analytics-${props.slug}-${team.value}`,
  () => fetchOrganizationAnalytics(props.slug, teamId.value),
  { server: false },
)
// The page calls this after assigning a course, moving a deadline, removing someone or changing a team
defineExpose({ refresh })

const figures = computed(() => {
  const totals = data.value
  if (!totals) return []
  return [
    { label: t('Completion rate'), value: `${totals.completionRate}%`, note: t('{done} of {total} assignments', { done: totals.completed, total: totals.assignments }) },
    { label: t('Active learners'), value: totals.activeLearners, note: t('of {count}, in the last 30 days', { count: totals.learners }) },
    { label: t('Overdue'), value: totals.overdue, note: t('past their deadline') },
    { label: t('Time learned (est.)'), value: formatMinutes(totals.minutesLearned), note: t('length of completed lessons') },
  ]
})

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest}m`
  return rest ? `${hours}h ${rest}m` : `${hours}h`
}

const downloading = ref(false)
async function download() {
  downloading.value = true
  try {
    await downloadTrainingReport(props.slug, teamId.value)
  } catch (err) {
    toast.error(t('Download failed'), getErrorMessage(err, t('Unable to download the report')))
  } finally {
    downloading.value = false
  }
}
</script>
