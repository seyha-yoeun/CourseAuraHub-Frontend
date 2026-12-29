<template>
  <div class="rounded-xl border border-white/8 bg-white/3 p-4 light:border-slate-200 light:bg-slate-50">
    <div v-if="pending" class="h-52 animate-pulse rounded-lg bg-white/5 light:bg-slate-100" />
    <p v-else-if="error || !data" class="text-xs text-rose-400 light:text-rose-600">
      {{ getErrorMessage(error, t('Unable to load where learners stop')) }}
      <button type="button" class="ml-1.5 cursor-pointer font-semibold underline" @click="refresh()">{{ t('Try again') }}</button>
    </p>

    <template v-else>
      <h3 class="text-[13px] font-bold text-slate-100 light:text-slate-900">{{ t('Learners who stopped, by point in the video') }}</h3>
      <p class="mt-0.5 text-xs text-white/50 light:text-slate-500">
        {{ t('{finished} finished · {stopped} stopped · {watching} still watching', { finished: data.finished, stopped: data.stopped, watching: data.stillWatching }) }}
      </p>
      <p class="mt-0.5 text-[11px] text-white/40 light:text-slate-500">{{ t('Stopped means unfinished and not back for {days} days.', { days: data.idleDays }) }}</p>

      <p v-if="!data.segments.length" class="mt-3 text-xs text-white/50 light:text-slate-500">{{ t('Add the video\'s length to see where learners stop.') }}</p>
      <p v-else-if="!worst" class="mt-3 text-xs text-white/50 light:text-slate-500">{{ t('Nobody has stopped partway through this video.') }}</p>
      <template v-else>
        <p class="mt-3 text-xs font-semibold text-slate-200 light:text-slate-800">
          {{ t('Most stop between {from} and {to} ({count}).', { from: formatPosition(worst.startSeconds), to: formatPosition(worst.endSeconds), count: worst.stopped }) }}
        </p>
        <div class="relative mt-3 h-44" aria-hidden="true">
          <Bar :data="chartData" :options="chartOptions" />
        </div>
        <details class="mt-3 text-xs text-white/60 light:text-slate-600">
          <summary class="cursor-pointer font-semibold">{{ t('Show as a table') }}</summary>
          <div class="mt-2 max-h-64 overflow-auto">
            <table class="w-full border-collapse text-left">
              <thead>
                <tr class="border-b border-white/8 light:border-slate-200">
                  <th class="py-1.5 pr-3 font-semibold">{{ t('Part of the video') }}</th>
                  <th class="py-1.5 pr-3 font-semibold">{{ t('Stopped here') }}</th>
                  <th class="py-1.5 font-semibold">{{ t('Got past it') }}</th>
                </tr>
              </thead>
              <tbody class="tabular-nums">
                <tr v-for="segment in data.segments" :key="segment.startSeconds">
                  <td class="py-1 pr-3">{{ rangeLabel(segment) }}</td>
                  <td class="py-1 pr-3">{{ segment.stopped }}</td>
                  <td class="py-1">{{ segment.remainingRate }}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ChartOptions } from 'chart.js'
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from 'chart.js'
import { Bar } from 'vue-chartjs'
import type { VideoDropOff } from '~/types/analytics'
import { formatPosition } from '~/composables/useCurriculum'
import { useInstructor } from '~/composables/useInstructor'
import { getErrorMessage } from '~/utils/apiError'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

const props = defineProps<{ slug: string, lessonId: number }>()

const { t } = useT()
const { fetchVideoDropOff } = useInstructor()
const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === 'dark')

const { data, pending, error, refresh } = useAsyncData(
  () => `video-drop-off-${props.slug}-${props.lessonId}`,
  () => fetchVideoDropOff(props.slug, props.lessonId),
  { server: false },
)

type Segment = VideoDropOff['segments'][number]

const worst = computed(() => {
  const top = (data.value?.segments ?? []).reduce<Segment | null>((max, segment) => (!max || segment.stopped > max.stopped ? segment : max), null)
  return top && top.stopped > 0 ? top : null
})

function rangeLabel(segment: Segment) {
  return `${formatPosition(segment.startSeconds)}–${formatPosition(segment.endSeconds)}`
}

const chartData = computed(() => ({
  labels: (data.value?.segments ?? []).map(segment => formatPosition(segment.startSeconds)),
  datasets: [{
    label: t('Stopped here'),
    data: (data.value?.segments ?? []).map(segment => segment.stopped),
    // The same brand colour as SalesChart: brand-500 on light, brand-400 on dark
    backgroundColor: isDark.value ? '#4dbb8f' : '#0e7c5a',
    borderRadius: 4,
    maxBarThickness: 24,
    categoryPercentage: 0.9,
    barPercentage: 0.9,
  }],
}))

const chartOptions = computed<ChartOptions<'bar'>>(() => {
  const tickColor = isDark.value ? 'rgba(255,255,255,0.5)' : '#64748b'
  const borderColor = isDark.value ? 'rgba(255,255,255,0.08)' : '#e5eae7'
  return {
    responsive: true,
    maintainAspectRatio: false,
    // Hovering anywhere in a column shows it, so short and empty bars are easy to read
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0d2a21',
        titleColor: '#ffffff',
        bodyColor: '#9fe3c6',
        padding: 10,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          title: (items) => {
            const segment = data.value?.segments[items[0]?.dataIndex ?? 0]
            return segment ? rangeLabel(segment) : ''
          },
          label: (item) => {
            const segment = data.value?.segments[item.dataIndex]
            return segment
              ? [t('{count} stopped here', { count: segment.stopped }), t('{rate}% got past it', { rate: segment.remainingRate })]
              : ''
          },
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: tickColor, font: { size: 11 }, maxRotation: 0, autoSkipPadding: 12 }, border: { color: borderColor } },
      y: { beginAtZero: true, grid: { color: isDark.value ? 'rgba(255,255,255,0.05)' : '#eef1ef' }, ticks: { color: tickColor, font: { size: 11 }, precision: 0, maxTicksLimit: 5 }, border: { display: false } },
    },
  }
})
</script>
