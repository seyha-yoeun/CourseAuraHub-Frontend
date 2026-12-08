<template>
  <div class="mx-auto flex w-full max-w-lg flex-col gap-5 py-2">
    <div role="note" class="flex items-start gap-2.5 rounded-[14px] border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-[13px] text-amber-200 light:border-amber-200 light:bg-amber-50 light:text-amber-800">
      <FlaskConical :size="18" class="mt-0.5 shrink-0" />
      <p><strong>{{ t('Test mode') }}.</strong> {{ t('This is the payment sandbox: no real money moves, and you choose what happens.') }}</p>
    </div>

    <div v-if="!payment && pending" class="flex flex-col gap-3" aria-hidden="true">
      <div class="h-28 animate-pulse rounded-[18px] bg-white/5 light:bg-slate-100" />
      <div class="h-48 animate-pulse rounded-[18px] bg-white/5 light:bg-slate-100" />
    </div>

    <div v-else-if="!payment" :class="emptyBox" role="alert">
      <p class="font-semibold text-slate-100 light:text-slate-900">{{ t('This test payment could not be found') }}</p>
      <p class="mt-1 text-xs text-white/50 light:text-slate-500">{{ getErrorMessage(error, t('Start the checkout again.')) }}</p>
      <NuxtLink to="/orders" :class="neutralAction" class="mt-4 inline-flex">{{ t('Back to your orders') }}</NuxtLink>
    </div>

    <section v-else :class="cardClass" class="flex flex-col gap-5" :aria-busy="busy">
      <header class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <p class="text-[11px] font-semibold tracking-wide text-white/45 uppercase light:text-slate-500">{{ t('You are paying for') }}</p>
          <h1 class="mt-1 text-lg leading-snug font-bold text-slate-100 light:text-slate-900">{{ payment.description }}</h1>
          <p class="mt-0.5 font-mono text-[11.5px] text-white/40 light:text-slate-400">{{ payment.paymentNumber }}</p>
        </div>
        <div class="shrink-0 text-right">
          <p class="text-2xl font-bold text-slate-50 tabular-nums light:text-slate-900">{{ formatMoney(payment.amount, payment.currency) }}</p>
          <span class="mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold" :class="statusPill[payment.status]">{{ statusLabel[payment.status] }}</span>
        </div>
      </header>

      <!-- Still to decide: a pretend card, and what should happen -->
      <template v-if="isOpen">
        <div class="rounded-[14px] border border-white/10 bg-linear-to-br from-slate-800 to-slate-900 p-4 text-white light:border-slate-300 light:from-slate-700 light:to-slate-900" aria-hidden="true">
          <div class="flex items-center justify-between text-[11px] text-white/60">
            <span>{{ t('Test card') }}</span>
            <CreditCard :size="18" />
          </div>
          <p class="mt-4 font-mono text-[17px] tracking-[0.14em]">4242 4242 4242 4242</p>
          <div class="mt-3 flex gap-6 font-mono text-[12px] text-white/70">
            <span>12/34</span>
            <span>123</span>
          </div>
        </div>

        <p v-if="payment.status === 'pending'" class="rounded-[12px] bg-white/5 px-3.5 py-2.5 text-[13px] text-white/70 light:bg-slate-50 light:text-slate-600">
          {{ t('This payment is pending, as a bank transfer would be. Finish it now, or leave it and it expires.') }}
        </p>

        <div class="flex flex-col gap-2">
          <button type="button" :class="primaryButton" class="w-full justify-center" :disabled="busy" @click="choose('paid')">
            <Loader2 v-if="choosing === 'paid'" :size="16" class="animate-spin" /><Lock v-else :size="15" />
            {{ t('Pay {amount}', { amount: formatMoney(payment.amount, payment.currency) }) }}
          </button>
          <div class="grid gap-2 sm:grid-cols-3">
            <button type="button" :class="neutralAction" class="justify-center" :disabled="busy" @click="choose('declined')">
              <Loader2 v-if="choosing === 'declined'" :size="14" class="animate-spin" /><Ban v-else :size="14" />
              {{ t('Decline') }}
            </button>
            <button v-if="payment.status === 'open'" type="button" :class="neutralAction" class="justify-center" :disabled="busy" @click="choose('pending')">
              <Loader2 v-if="choosing === 'pending'" :size="14" class="animate-spin" /><Hourglass v-else :size="14" />
              {{ t('Leave pending') }}
            </button>
            <button type="button" :class="[neutralAction, payment.status === 'pending' && 'sm:col-span-2']" class="justify-center" :disabled="busy" @click="choose('expired')">
              <Loader2 v-if="choosing === 'expired'" :size="14" class="animate-spin" /><TimerOff v-else :size="14" />
              {{ t('Let it expire') }}
            </button>
          </div>
        </div>

        <label class="flex cursor-pointer items-start gap-2.5 text-[13px] text-white/70 light:text-slate-600">
          <input v-model="sendTwice" type="checkbox" class="mt-0.5 size-4 accent-brand-500">
          <span>{{ t('Send the result twice, as providers sometimes do. The order should still change only once.') }}</span>
        </label>

        <p class="text-xs text-white/40 light:text-slate-400" :title="formatDateTime(payment.expiresAt)">
          {{ minutesLeft > 0 ? t('Expires in {count} min', { count: minutesLeft }) : t('Expires any moment') }}
        </p>
      </template>

      <!-- Decided: wait for the app to hear about it, then send the buyer back -->
      <div v-else class="flex flex-col items-center gap-3 py-4 text-center">
        <component :is="result.icon" :size="36" :class="result.iconClass" />
        <p class="text-base font-bold text-slate-100 light:text-slate-900">{{ result.title }}</p>
        <p class="max-w-sm text-[13px] text-white/60 light:text-slate-500">
          <template v-if="!payment.webhookDelivered && payment.status !== 'refunded'">
            <Loader2 :size="13" class="mr-1 inline animate-spin align-[-2px]" />{{ t('Telling the app… the result arrives as a webhook in a few seconds.') }}
          </template>
          <template v-else>{{ result.text }}</template>
        </p>
        <NuxtLink :to="payment.returnPath" :class="primaryButton" class="mt-2">
          {{ payment.returnPath === '/subscription' ? t('Back to your subscription') : t('Back to your orders') }}
        </NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { Ban, CheckCircle2, Clock, CreditCard, FlaskConical, Hourglass, Loader2, Lock, TimerOff, Undo2, XCircle } from 'lucide-vue-next'
import type { Component } from 'vue'
import { useAppToast } from '~/composables/useAppToast'
import { formatMoney } from '~/composables/useCart'
import { usePaymentSandbox } from '~/composables/usePaymentSandbox'
import type { SandboxCheckout, SandboxOutcome, SandboxPaymentStatus } from '~/types/paymentSandbox'
import { getErrorMessage } from '~/utils/apiError'
import { formatDateTime } from '~/utils/dateTime'
import { cardClass, emptyBox, neutralAction, primaryButton } from '~/utils/ui'

const { t } = useT()
useHead({ title: t('Test payment') })

const POLL_MS = 2000
const MAX_POLLS = 45

const route = useRoute()
const sandbox = usePaymentSandbox()
const toast = useAppToast()
const id = computed(() => String(route.params.id))

const { data, pending, error, refresh } = await useAsyncData(`sandbox-payment-${id.value}`, () => sandbox.get(id.value), { server: false })
const payment = ref<SandboxCheckout | null>(null)
watch(data, (value) => {
  if (value) payment.value = value
}, { immediate: true })

const choosing = ref<SandboxOutcome | null>(null)
const busy = computed(() => choosing.value !== null)
const sendTwice = ref(false)
const isOpen = computed(() => payment.value?.status === 'open' || payment.value?.status === 'pending')

const now = ref(Date.now())
const minutesLeft = computed(() => payment.value ? Math.ceil((new Date(payment.value.expiresAt).getTime() - now.value) / 60000) : 0)

const statusLabel: Record<SandboxPaymentStatus, string> = {
  open: t('Waiting for you'),
  pending: t('Pending'),
  paid: t('Paid'),
  declined: t('Declined'),
  expired: t('Expired'),
  refunded: t('Refunded'),
}
const statusPill: Record<SandboxPaymentStatus, string> = {
  open: 'border-sky-400/30 bg-sky-400/12 text-sky-300 light:border-sky-200 light:bg-sky-50 light:text-sky-700',
  pending: 'border-amber-400/30 bg-amber-400/12 text-amber-300 light:border-amber-200 light:bg-amber-50 light:text-amber-700',
  paid: 'border-emerald-400/30 bg-emerald-400/12 text-emerald-400 light:border-emerald-300 light:bg-emerald-50 light:text-emerald-700',
  declined: 'border-rose-400/30 bg-rose-400/12 text-rose-300 light:border-rose-200 light:bg-rose-50 light:text-rose-700',
  expired: 'border-slate-400/30 bg-slate-400/12 text-slate-300 light:border-slate-300 light:bg-slate-100 light:text-slate-600',
  refunded: 'border-slate-400/30 bg-slate-400/12 text-slate-300 light:border-slate-300 light:bg-slate-100 light:text-slate-600',
}

const result = computed<{ icon: Component, iconClass: string, title: string, text: string }>(() => {
  switch (payment.value?.status) {
    case 'paid':
      return { icon: CheckCircle2, iconClass: 'text-emerald-400', title: t('Payment approved'), text: t('The app has it: your order is updated.') }
    case 'declined':
      return { icon: XCircle, iconClass: 'text-rose-400', title: t('Payment declined'), text: t('The app has it: the order is marked failed, and you were not enrolled.') }
    case 'refunded':
      return { icon: Undo2, iconClass: 'text-slate-400', title: t('Refunded'), text: t('This test payment was refunded.') }
    default:
      return { icon: Clock, iconClass: 'text-slate-400', title: t('This test payment expired'), text: t('The app has it: the order is marked failed. Start the checkout again to try once more.') }
  }
})

async function choose(outcome: SandboxOutcome) {
  if (!payment.value || busy.value) return
  choosing.value = outcome
  try {
    payment.value = await sandbox.complete(payment.value.id, outcome, sendTwice.value)
    startPolling()
  } catch (err) {
    toast.error(t('Not submitted'), getErrorMessage(err, t('Unable to finish the test payment')))
    await refresh()
  } finally {
    choosing.value = null
  }
}

// After a decision, watch for the webhook to reach the app
let poll: ReturnType<typeof setInterval> | null = null
let polls = 0
function startPolling() {
  stopPolling()
  polls = 0
  poll = setInterval(async () => {
    polls++
    if (!payment.value || payment.value.webhookDelivered || isOpen.value || polls > MAX_POLLS) {
      stopPolling()
      return
    }
    try {
      payment.value = await sandbox.get(payment.value.id)
    } catch {
      // Try again on the next tick
    }
  }, POLL_MS)
}
function stopPolling() {
  if (poll) clearInterval(poll)
  poll = null
}

let clock: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  clock = setInterval(() => { now.value = Date.now() }, 30_000)
})
watch(payment, (value) => {
  // Opened again after deciding, before the webhook went out
  if (value && !value.webhookDelivered && !isOpen.value && !poll) startPolling()
})
onBeforeUnmount(() => {
  stopPolling()
  if (clock) clearInterval(clock)
})
</script>
