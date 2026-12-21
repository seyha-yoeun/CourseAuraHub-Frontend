<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 :class="pageTitle">{{ t('System Status') }}</h1>
        <p :class="pageSubtitle">{{ t('Live health of the API and the services it depends on. Prometheus and Grafana keep the history.') }}</p>
      </div>
      <div class="flex items-center gap-3">
        <span v-if="status" class="text-xs text-white/45 light:text-slate-500" aria-live="polite">{{ t('Checked {time}', { time: ago(status.checkedAt) }) }}</span>
        <button type="button" :class="neutralAction" :disabled="pending" @click="refresh()">
          <RefreshCw :size="15" :class="pending && 'animate-spin motion-reduce:animate-none'" />
          {{ t('Check again') }}
        </button>
      </div>
    </div>

    <div v-if="error && !status" :class="emptyBox" role="alert">
      <p class="font-semibold text-rose-300 light:text-rose-700">{{ t('Unable to load the system status') }}</p>
      <p class="mt-1 text-xs text-white/50 light:text-slate-500">{{ getErrorMessage(error, t('Try again in a moment')) }}</p>
    </div>

    <div v-else-if="!status" class="flex flex-col gap-3" aria-hidden="true">
      <div class="h-16 animate-pulse rounded-[18px] bg-white/5 light:bg-slate-100" />
      <div class="grid gap-3 sm:grid-cols-3">
        <div v-for="n in 3" :key="n" class="h-28 animate-pulse rounded-[18px] bg-white/5 light:bg-slate-100" />
      </div>
    </div>

    <template v-else>
      <!-- Overall: one line that says whether anything needs a look -->
      <div class="flex items-center gap-3 rounded-[18px] border p-4" :class="overallStyle[status.overall].box" role="status">
        <component :is="overallStyle[status.overall].icon" :size="22" class="shrink-0" />
        <div>
          <p class="font-bold">{{ overallStyle[status.overall].title }}</p>
          <p class="text-xs opacity-80">{{ overallStyle[status.overall].text }}</p>
        </div>
      </div>

      <section :aria-label="t('Services')">
        <h2 :class="sectionTitle" class="mb-3">{{ t('Services') }}</h2>
        <ul class="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
          <li v-for="component in status.components" :key="component.name" :class="cardClass" class="flex flex-col gap-2">
            <div class="flex items-center gap-2.5">
              <span class="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 light:border-slate-200 light:bg-slate-50">
                <component :is="componentIcon[component.name] ?? Server" :size="17" class="text-white/70 light:text-slate-600" />
              </span>
              <span class="min-w-0 truncate font-semibold text-slate-100 light:text-slate-900">{{ componentLabel(component.name) }}</span>
              <span class="ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold" :class="statusPill[component.status]">
                {{ statusLabel[component.status] }}
              </span>
            </div>
            <p class="text-[13px] text-white/60 light:text-slate-600">{{ t(component.detail) }}</p>
            <p v-if="component.latencyMs !== null" class="mt-auto text-[11px] text-white/40 tabular-nums light:text-slate-400">
              {{ t('{ms} ms', { ms: component.latencyMs }) }}
            </p>
          </li>
        </ul>
      </section>

      <div class="grid gap-3 lg:grid-cols-2">
        <section :class="cardClass" class="flex flex-col gap-3">
          <div>
            <h2 :class="sectionTitle">{{ t('Outside services') }}</h2>
            <p class="mt-0.5 text-xs text-white/50 light:text-slate-500">{{ t('After repeated failures, calls to a service pause for 30 seconds instead of making people wait.') }}</p>
          </div>
          <p v-if="!status.circuits.length" class="text-[13px] text-white/50 light:text-slate-500">{{ t('No outside service has been called yet.') }}</p>
          <ul v-else class="m-0 flex list-none flex-col divide-y divide-white/8 p-0 light:divide-slate-100">
            <li v-for="circuit in status.circuits" :key="circuit.name" class="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
              <span class="min-w-0 flex-1 truncate text-[13px] text-slate-200 light:text-slate-700">{{ circuitLabel(circuit.name) }}</span>
              <span class="shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold" :class="circuitPill[circuit.state]">
                {{ circuitStateLabel[circuit.state] }}
              </span>
            </li>
          </ul>
        </section>

        <section :class="cardClass" class="flex flex-col gap-3">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 :class="sectionTitle">{{ t('Email outbox') }}</h2>
              <p class="mt-0.5 text-xs text-white/50 light:text-slate-500">
                {{ status.emailOutbox?.oldestPendingAt
                  ? t('Oldest waiting since {time}', { time: ago(status.emailOutbox.oldestPendingAt) })
                  : t('Nothing is waiting.') }}
              </p>
            </div>
            <NuxtLink to="/admin/emails" class="shrink-0 text-xs font-semibold text-brand-300 no-underline hover:text-brand-200 light:text-brand-700">
              {{ t('Open Emails') }}
            </NuxtLink>
          </div>
          <dl v-if="status.emailOutbox" class="m-0 grid grid-cols-3 gap-2">
            <div v-for="stat in outboxStats" :key="stat.label" class="rounded-xl border border-white/8 bg-white/3 p-3 light:border-slate-200 light:bg-slate-50">
              <dt class="text-[11px] text-white/50 light:text-slate-500">{{ stat.label }}</dt>
              <dd class="m-0 mt-1 text-xl font-bold tabular-nums" :class="stat.alert ? 'text-rose-300 light:text-rose-600' : 'text-slate-100 light:text-slate-900'">{{ stat.value }}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section :class="cardClass" class="flex flex-col gap-3">
        <div>
          <h2 :class="sectionTitle">{{ t('Scheduled jobs') }}</h2>
          <p class="mt-0.5 text-xs text-white/50 light:text-slate-500">{{ t('When each background job last started, on any server. A job runs on one server at a time.') }}</p>
        </div>
        <p v-if="!status.jobs.length" class="text-[13px] text-white/50 light:text-slate-500">{{ t('No job has run yet.') }}</p>
        <div v-else class="-mx-1 overflow-x-auto">
          <table class="w-full min-w-[480px] border-collapse text-left text-[13px]">
            <thead>
              <tr :class="headRow">
                <th scope="col" class="px-1 py-2 font-medium">{{ t('Job') }}</th>
                <th scope="col" class="px-1 py-2 font-medium">{{ t('Last started') }}</th>
                <th scope="col" class="px-1 py-2 font-medium">{{ t('Held until') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="job in status.jobs" :key="job.name" class="border-b border-white/5 last:border-0 light:border-slate-100">
                <td class="px-1 py-2">
                  <span class="text-slate-100 light:text-slate-900">{{ jobLabel(job.name) }}</span>
                  <span class="ml-2 font-mono text-[11px] text-white/35 light:text-slate-400">{{ job.name }}</span>
                </td>
                <td class="px-1 py-2 text-white/60 tabular-nums light:text-slate-600" :title="formatDateTime(job.lastStartedAt)">
                  {{ job.lastStartedAt ? ago(job.lastStartedAt) : '—' }}
                </td>
                <td class="px-1 py-2 text-white/60 tabular-nums light:text-slate-600" :title="formatDateTime(job.leaseEndsAt)">
                  {{ job.leaseEndsAt ? untilOrAgo(job.leaseEndsAt) : '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Database, HardDrive, Mail, RefreshCw, Server, XCircle } from 'lucide-vue-next'
import type { Component } from 'vue'
import { useSystemStatus } from '~/composables/useSystemStatus'
import type { CircuitState, SystemComponentStatus, SystemOverall } from '~/types/systemStatus'
import { getErrorMessage } from '~/utils/apiError'
import { formatDate, formatDateTime } from '~/utils/dateTime'
import { cardClass, emptyBox, headRow, neutralAction, pageSubtitle, pageTitle, sectionTitle } from '~/utils/ui'

const { t } = useT()

definePageMeta({ requiresAdmin: true })
useHead({ title: t('System Status') })

const REFRESH_MS = 30_000

const api = useSystemStatus()
const { data: status, pending, error, refresh } = await useAsyncData('admin-system-status', () => api.load(), { server: false })

// Fresh numbers while the page is open (not while the tab is in the background)
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => {
    if (!document.hidden && !pending.value) refresh()
  }, REFRESH_MS)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

const overallStyle: Record<SystemOverall, { box: string, icon: Component, title: string, text: string }> = {
  ok: {
    box: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300 light:border-emerald-200 light:bg-emerald-50 light:text-emerald-800',
    icon: CheckCircle2,
    title: t('All systems working'),
    text: t('Everything the app depends on is answering.'),
  },
  degraded: {
    box: 'border-amber-400/30 bg-amber-400/10 text-amber-300 light:border-amber-200 light:bg-amber-50 light:text-amber-800',
    icon: AlertTriangle,
    title: t('Something needs attention'),
    text: t('The app still works, but a service below is struggling.'),
  },
  down: {
    box: 'border-rose-400/30 bg-rose-400/10 text-rose-300 light:border-rose-200 light:bg-rose-50 light:text-rose-800',
    icon: XCircle,
    title: t('The database is down'),
    text: t('Most of the app is unavailable until it answers again.'),
  },
}

const statusLabel: Record<SystemComponentStatus, string> = {
  up: t('Working'),
  degraded: t('Needs attention'),
  down: t('Down'),
  disabled: t('Switched off'),
}
const statusPill: Record<SystemComponentStatus, string> = {
  up: 'border-emerald-400/30 bg-emerald-400/12 text-emerald-400 light:border-emerald-300 light:bg-emerald-50 light:text-emerald-700',
  degraded: 'border-amber-400/30 bg-amber-400/12 text-amber-300 light:border-amber-200 light:bg-amber-50 light:text-amber-700',
  down: 'border-rose-400/30 bg-rose-400/12 text-rose-300 light:border-rose-200 light:bg-rose-50 light:text-rose-700',
  disabled: 'border-slate-400/30 bg-slate-400/12 text-slate-300 light:border-slate-300 light:bg-slate-100 light:text-slate-600',
}
const circuitStateLabel: Record<CircuitState, string> = {
  closed: t('Working'),
  open: t('Paused'),
  half_open: t('Testing'),
}
const circuitPill: Record<CircuitState, string> = {
  closed: statusPill.up,
  open: statusPill.down,
  half_open: statusPill.degraded,
}
const componentIcon: Record<string, Component> = { database: Database, storage: HardDrive, mail: Mail }

function componentLabel(name: string) {
  return ({ database: t('Database'), storage: t('File storage'), mail: t('Email delivery') } as Record<string, string>)[name] ?? name
}

function circuitLabel(name: string) {
  if (name.startsWith('web-push:')) return t('Browser push ({host})', { host: name.slice('web-push:'.length) })
  return ({
    'storage': t('File storage'),
    'mail': t('Email delivery'),
    'code-runner': t('Code runner'),
    'assistant': t('AI study assistant'),
    'telegram': t('Telegram'),
  } as Record<string, string>)[name] ?? name
}

function jobLabel(name: string) {
  return ({
    'auth-maintenance': t('Sign-in cleanup'),
    'catalog-events-prune': t('Catalog analytics cleanup'),
    'weekly-report': t('Weekly admin report'),
    'file-cleanup': t('Unused upload cleanup'),
    'live-session-reminders': t('Live class reminders'),
    'notification-digest': t('Notification email digests'),
    'instructor-earnings-release': t('Instructor earnings release'),
    'referral-rewards': t('Referral rewards'),
    'learner-reminders': t('Learner reminders'),
    'subscription-renewals': t('Subscription renewals'),
    'telegram-polling': t('Telegram messages'),
    'video-transcode': t('Video processing'),
    'email-outbox-purge': t('Email outbox cleanup'),
    'recommendations-precompute': t('Recommendation ranking'),
    'wishlist-price-alerts': t('Wishlist sale alerts'),
    'cart-reminders': t('Abandoned cart reminders'),
  } as Record<string, string>)[name] ?? name
}

const outboxStats = computed(() => {
  const outbox = status.value?.emailOutbox
  if (!outbox) return []
  return [
    { label: t('Waiting to send'), value: outbox.pending, alert: false },
    { label: t('Gave up (24h)'), value: outbox.failedLastDay, alert: outbox.failedLastDay > 0 },
    { label: t('Gave up (30 days)'), value: outbox.failed, alert: false },
  ]
})

/** "5 min ago" style, for times that have passed. */
function ago(value: string) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)
  if (minutes < 1) return t('moments ago')
  if (minutes < 60) return t('{count} min ago', { count: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('{count} hr ago', { count: hours })
  const days = Math.floor(hours / 24)
  return days < 7 ? t('{count} days ago', { count: days }) : formatDate(value)
}

/** A lease end: "in 3 min" while it's held, else when it ended. */
function untilOrAgo(value: string) {
  const minutes = Math.ceil((new Date(value).getTime() - Date.now()) / 60000)
  if (minutes <= 0) return ago(value)
  if (minutes < 60) return t('in {count} min', { count: minutes })
  return t('in {count} hr', { count: Math.ceil(minutes / 60) })
}
</script>
