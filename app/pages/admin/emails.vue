<template>
  <div class="flex flex-col gap-6">
    <div>
      <h1 :class="pageTitle">{{ t('Emails') }}</h1>
      <p :class="pageSubtitle">{{ t('Every email the platform sends goes through this outbox. Failed sends are retried for about 9 hours; after that you can send them again here.') }}</p>
    </div>

    <div class="flex flex-wrap gap-2" role="group" :aria-label="t('Filter emails by status')">
      <button
        v-for="option in statusOptions"
        :key="option.value"
        type="button"
        class="cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors"
        :class="status === option.value
          ? 'border-brand-400 bg-brand-500/15 text-brand-200 light:border-brand-500 light:bg-brand-50 light:text-brand-800'
          : 'border-white/10 bg-white/5 text-white/65 hover:bg-white/10 light:border-slate-200 light:bg-white light:text-slate-600 light:hover:bg-slate-50'"
        :aria-pressed="status === option.value"
        @click="status = option.value"
      >
        {{ option.label }}
      </button>
    </div>

    <div v-if="pending && !data" class="flex flex-col gap-3">
      <div v-for="i in 4" :key="i" class="h-14 animate-pulse rounded-[14px] bg-white/5 light:bg-slate-100" />
    </div>
    <p v-else-if="error" :class="emptyBox">{{ getErrorMessage(error, t('Unable to load emails')) }}</p>
    <p v-else-if="!items.length" :class="emptyBox">{{ status === 'FAILED' ? t('No failed emails. Everything went out.') : t('No emails here.') }}</p>

    <DataTableFrame v-else :label="t('Emails')" :scroll-key="`${status}:${page}:${pageSize}`" :class="pending && 'opacity-60 transition-opacity'">
      <table class="w-full min-w-230 border-collapse text-left text-[13px]">
        <thead>
          <tr :class="headRow">
            <th class="px-4 py-3 font-semibold">{{ t('Recipient') }}</th>
            <th class="px-4 py-3 font-semibold">{{ t('Subject') }}</th>
            <th class="px-4 py-3 font-semibold">{{ t('Status') }}</th>
            <th class="px-4 py-3 text-right font-semibold">{{ t('Attempts') }}</th>
            <th class="px-4 py-3 font-semibold">{{ t('Last error') }}</th>
            <th class="px-4 py-3 font-semibold">{{ t('When') }}</th>
            <th class="px-4 py-3"><span class="sr-only">{{ t('Actions') }}</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-white/6 light:divide-slate-200">
          <tr v-for="item in items" :key="item.id">
            <td class="max-w-56 truncate px-4 py-3 text-slate-100 light:text-slate-900" :title="item.recipient">{{ item.recipient }}</td>
            <td class="max-w-72 truncate px-4 py-3 text-white/75 light:text-slate-700" :title="item.subject">{{ item.subject }}</td>
            <td class="px-4 py-3">
              <span class="inline-flex rounded-full border px-2.5 py-0.75 text-[11px] font-semibold whitespace-nowrap" :class="statusClass[item.status]">{{ statusLabel[item.status] }}</span>
            </td>
            <td class="px-4 py-3 text-right text-white/70 tabular-nums light:text-slate-600">{{ item.attempts }}</td>
            <td class="px-4 py-3 font-mono text-[11.5px] text-white/55 light:text-slate-500">{{ item.lastError || '—' }}</td>
            <td class="px-4 py-3 text-xs whitespace-nowrap text-white/60 light:text-slate-500">
              <span class="block" :title="formatDateTime(item.createdAt)">{{ t('Queued {when}', { when: ago(item.createdAt) }) }}</span>
              <span v-if="item.status === 'SENT' && item.sentAt" class="block" :title="formatDateTime(item.sentAt)">{{ t('Sent {when}', { when: ago(item.sentAt) }) }}</span>
              <span v-else-if="item.status === 'PENDING' && item.nextAttemptAt" class="block" :title="formatDateTime(item.nextAttemptAt)">{{ t('Next try {when}', { when: until(item.nextAttemptAt) }) }}</span>
              <span v-else-if="item.status === 'EXPIRED' && item.expiresAt" class="block" :title="formatDateTime(item.expiresAt)">{{ t('Expired {when}', { when: ago(item.expiresAt) }) }}</span>
            </td>
            <td class="px-4 py-3 text-right">
              <button
                v-if="item.canRetry"
                type="button"
                :class="neutralAction"
                class="inline-flex items-center gap-1.5 px-3! py-1.5! text-xs! whitespace-nowrap"
                :disabled="retrying !== null"
                @click="resend(item)"
              >
                <Loader2 v-if="retrying === item.id" :size="13" class="animate-spin" /><RotateCw v-else :size="13" />
                {{ t('Send again') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <template #footer>
        <TablePagination v-model:page="page" v-model:page-size="pageSize" :total="total" :disabled="pending" />
      </template>
    </DataTableFrame>
  </div>
</template>

<script setup lang="ts">
import { Loader2, RotateCw } from 'lucide-vue-next'
import DataTableFrame from '~/components/shared/DataTableFrame.vue'
import TablePagination from '~/components/shared/TablePagination.vue'
import { useAppToast } from '~/composables/useAppToast'
import { DEFAULT_PAGE_SIZE } from '~/composables/useClientPagination'
import { useEmailOutbox } from '~/composables/useEmailOutbox'
import type { EmailOutboxEntry, EmailOutboxStatus } from '~/types/emailOutbox'
import { getErrorMessage } from '~/utils/apiError'
import { formatDate, formatDateTime } from '~/utils/dateTime'
import { emptyBox, headRow, neutralAction, pageSubtitle, pageTitle } from '~/utils/ui'

const { t } = useT()

definePageMeta({ requiresAdmin: true })
useHead({ title: t('Emails') })

const outbox = useEmailOutbox()
const toast = useAppToast()

const status = ref<EmailOutboxStatus | 'all'>('all')
const page = ref(0)
const pageSize = ref(DEFAULT_PAGE_SIZE)
const retrying = ref<number | null>(null)

const statusOptions: { value: EmailOutboxStatus | 'all', label: string }[] = [
  { value: 'all', label: t('All') },
  { value: 'PENDING', label: t('Waiting') },
  { value: 'SENT', label: t('Sent') },
  { value: 'FAILED', label: t('Failed') },
  { value: 'EXPIRED', label: t('Expired') },
]
const statusLabel: Record<EmailOutboxStatus, string> = {
  PENDING: t('Waiting'),
  SENT: t('Sent'),
  FAILED: t('Failed'),
  EXPIRED: t('Expired'),
}
const statusClass: Record<EmailOutboxStatus, string> = {
  PENDING: 'border-amber-400/30 bg-amber-400/12 text-amber-300 light:border-amber-200 light:bg-amber-50 light:text-amber-700',
  SENT: 'border-emerald-400/30 bg-emerald-400/12 text-emerald-400 light:border-emerald-300 light:bg-emerald-50 light:text-emerald-700',
  FAILED: 'border-rose-400/30 bg-rose-400/12 text-rose-300 light:border-rose-200 light:bg-rose-50 light:text-rose-700',
  EXPIRED: 'border-slate-400/30 bg-slate-400/12 text-slate-300 light:border-slate-300 light:bg-slate-100 light:text-slate-600',
}

const { data, pending, error, refresh } = await useAsyncData(
  'admin-emails',
  () => outbox.list(status.value, page.value, pageSize.value),
  { server: false, watch: [status, page, pageSize] },
)
const items = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)

watch(status, () => {
  page.value = 0
})

/** "5m ago" style, for times that have passed. */
function ago(value: string) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)
  if (minutes < 1) return t('just now')
  if (minutes < 60) return t('{count}m ago', { count: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('{count}h ago', { count: hours })
  const days = Math.floor(hours / 24)
  return days < 7 ? t('{count}d ago', { count: days }) : formatDate(value)
}

/** "in 5m" style, for the next attempt. */
function until(value: string) {
  const minutes = Math.ceil((new Date(value).getTime() - Date.now()) / 60000)
  if (minutes <= 0) return t('any moment')
  if (minutes < 60) return t('in {count}m', { count: minutes })
  return t('in {count}h', { count: Math.ceil(minutes / 60) })
}

async function resend(item: EmailOutboxEntry) {
  retrying.value = item.id
  try {
    const updated = await outbox.retry(item.id)
    toast.success(t('Email queued'), t('It is being sent to {email}.', { email: updated.recipient }))
    await refresh()
  } catch (err) {
    toast.error(t('Not sent again'), getErrorMessage(err, t('Unable to send the email again')))
  } finally {
    retrying.value = null
  }
}
</script>
