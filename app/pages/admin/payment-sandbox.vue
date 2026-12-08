<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 :class="pageTitle">{{ t('Payment Sandbox') }}</h1>
        <p :class="pageSubtitle">{{ t('Webhooks the test payment provider sent to the app. Replay one to check that a repeated webhook changes nothing.') }}</p>
      </div>
      <button type="button" :class="neutralAction" :disabled="pending" @click="refresh()">
        <RefreshCw :size="15" :class="pending && 'animate-spin motion-reduce:animate-none'" />
        {{ t('Refresh') }}
      </button>
    </div>

    <div v-if="pending && !data" class="flex flex-col gap-3" aria-hidden="true">
      <div v-for="i in 4" :key="i" class="h-14 animate-pulse rounded-[14px] bg-white/5 light:bg-slate-100" />
    </div>
    <div v-else-if="sandboxOff" :class="emptyBox">
      <p class="font-semibold text-slate-100 light:text-slate-900">{{ t('The payment sandbox is switched off') }}</p>
      <p class="mt-1 text-xs text-white/50 light:text-slate-500">{{ t('Start the backend with PAYMENT_PROVIDER=sandbox and a PAYMENT_WEBHOOK_SECRET to use test payments.') }}</p>
    </div>
    <p v-else-if="error" :class="emptyBox" role="alert">{{ getErrorMessage(error, t('Unable to load the sandbox webhooks')) }}</p>
    <p v-else-if="!items.length" :class="emptyBox">{{ t('No test payments yet. Buy a paid course to see its webhook here.') }}</p>

    <DataTableFrame v-else :label="t('Sandbox webhooks')" :scroll-key="`${page}:${pageSize}`" :class="pending && 'opacity-60 transition-opacity'">
      <table class="w-full min-w-230 border-collapse text-left text-[13px]">
        <thead>
          <tr :class="headRow">
            <th class="px-4 py-3 font-semibold">{{ t('Payment') }}</th>
            <th class="px-4 py-3 font-semibold">{{ t('Result sent') }}</th>
            <th class="px-4 py-3 font-semibold">{{ t('Status') }}</th>
            <th class="px-4 py-3 text-right font-semibold">{{ t('Attempts') }}</th>
            <th class="px-4 py-3 font-semibold">{{ t('App answered') }}</th>
            <th class="px-4 py-3 font-semibold">{{ t('When') }}</th>
            <th class="px-4 py-3"><span class="sr-only">{{ t('Actions') }}</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-white/6 light:divide-slate-200">
          <tr v-for="item in items" :key="item.id">
            <td class="px-4 py-3">
              <span class="block font-mono text-[12px] text-slate-100 light:text-slate-900">{{ item.paymentNumber }}</span>
              <span v-if="item.duplicateOf" class="block text-[11px] text-white/45 light:text-slate-500">{{ t('Repeat of #{id}', { id: item.duplicateOf }) }}</span>
            </td>
            <td class="px-4 py-3">
              <span class="inline-flex rounded-full border px-2.5 py-0.75 text-[11px] font-semibold" :class="item.outcome === 'paid' ? pill.good : pill.bad">
                {{ item.outcome === 'paid' ? t('Paid') : t('Failed') }}
              </span>
            </td>
            <td class="px-4 py-3">
              <span class="inline-flex rounded-full border px-2.5 py-0.75 text-[11px] font-semibold whitespace-nowrap" :class="statusClass[item.status]">{{ statusLabel[item.status] }}</span>
            </td>
            <td class="px-4 py-3 text-right text-white/70 tabular-nums light:text-slate-600">{{ item.attempts }}</td>
            <td class="px-4 py-3 font-mono text-[11.5px] text-white/60 light:text-slate-500">
              {{ item.responseStatus ? `HTTP ${item.responseStatus}` : '—' }}
              <span v-if="item.lastError" class="block text-rose-300 light:text-rose-600">{{ item.lastError }}</span>
            </td>
            <td class="px-4 py-3 text-xs whitespace-nowrap text-white/60 light:text-slate-500">
              <span v-if="item.deliveredAt" :title="formatDateTime(item.deliveredAt)">{{ t('Delivered {when}', { when: ago(item.deliveredAt) }) }}</span>
              <span v-else :title="formatDateTime(item.deliverAt)">{{ t('Next try {when}', { when: until(item.deliverAt) }) }}</span>
            </td>
            <td class="px-4 py-3 text-right">
              <button
                type="button"
                :class="neutralAction"
                class="inline-flex items-center gap-1.5 px-3! py-1.5! text-xs! whitespace-nowrap"
                :disabled="replaying !== null"
                :title="t('Send the same webhook again')"
                @click="replay(item.id)"
              >
                <Loader2 v-if="replaying === item.id" :size="13" class="animate-spin" /><RotateCw v-else :size="13" />
                {{ t('Replay') }}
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
import { Loader2, RefreshCw, RotateCw } from 'lucide-vue-next'
import DataTableFrame from '~/components/shared/DataTableFrame.vue'
import TablePagination from '~/components/shared/TablePagination.vue'
import { useAppToast } from '~/composables/useAppToast'
import { DEFAULT_PAGE_SIZE } from '~/composables/useClientPagination'
import { usePaymentSandbox } from '~/composables/usePaymentSandbox'
import type { SandboxWebhook } from '~/types/paymentSandbox'
import { getErrorMessage } from '~/utils/apiError'
import { formatDate, formatDateTime } from '~/utils/dateTime'
import { emptyBox, headRow, neutralAction, pageSubtitle, pageTitle } from '~/utils/ui'

const { t } = useT()

definePageMeta({ requiresAdmin: true })
useHead({ title: t('Payment Sandbox') })

const sandbox = usePaymentSandbox()
const toast = useAppToast()
const page = ref(0)
const pageSize = ref(DEFAULT_PAGE_SIZE)
const replaying = ref<number | null>(null)

const { data, pending, error, refresh } = await useAsyncData(
  'admin-payment-sandbox',
  () => sandbox.webhooks(page.value, pageSize.value),
  { server: false, watch: [page, pageSize] },
)
const items = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
// Without PAYMENT_PROVIDER=sandbox the backend has no such endpoint
const sandboxOff = computed(() => (error.value as { statusCode?: number } | null)?.statusCode === 404)

const pill = {
  good: 'border-emerald-400/30 bg-emerald-400/12 text-emerald-400 light:border-emerald-300 light:bg-emerald-50 light:text-emerald-700',
  bad: 'border-rose-400/30 bg-rose-400/12 text-rose-300 light:border-rose-200 light:bg-rose-50 light:text-rose-700',
}
const statusLabel: Record<SandboxWebhook['status'], string> = {
  scheduled: t('Waiting'),
  delivered: t('Delivered'),
  failed: t('Failed'),
}
const statusClass: Record<SandboxWebhook['status'], string> = {
  scheduled: 'border-amber-400/30 bg-amber-400/12 text-amber-300 light:border-amber-200 light:bg-amber-50 light:text-amber-700',
  delivered: pill.good,
  failed: pill.bad,
}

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

async function replay(id: number) {
  replaying.value = id
  try {
    await sandbox.replay(id)
    toast.success(t('Webhook queued'), t('It goes out again in a moment. The order should not change.'))
    page.value = 0
    await refresh()
  } catch (err) {
    toast.error(t('Not sent again'), getErrorMessage(err, t('Unable to send the webhook again')))
  } finally {
    replaying.value = null
  }
}
</script>
