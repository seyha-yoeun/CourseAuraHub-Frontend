<template>
  <article class="relative overflow-hidden rounded-[18px] border border-white/10 bg-white/4 p-4 transition-colors hover:border-brand-500/30 sm:p-5 light:border-slate-200 light:bg-white light:hover:border-brand-200">
    <!-- A thin accent along the top, in the group colours -->
    <span class="absolute inset-x-0 top-0 h-0.75 bg-linear-to-r from-violet-400 via-brand-400 to-brand-600" aria-hidden="true" />

    <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div class="flex min-w-0 flex-1 items-start gap-4">
        <!-- The group, with whoever invited you tucked on its corner -->
        <div class="relative shrink-0">
          <ChatAvatar type="group" size="lg" />
          <ChatAvatar v-if="invite.inviter" :person="invite.inviter" size="sm" class="absolute! -right-1.5 -bottom-1.5 ring-2 ring-[#121a16] light:ring-white" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="truncate text-[15px] font-bold text-slate-50 light:text-slate-900">{{ invite.groupTitle }}</p>
          <p class="mt-0.5 text-[13px] text-white/60 light:text-slate-600">
            {{ t('{name} invited you to join', { name: invite.inviter?.name ?? t('Someone') }) }}
          </p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <span v-if="invite.course" :class="chip"><BookOpen :size="12" /> <span class="max-w-48 truncate">{{ invite.course.title }}</span></span>
            <span :class="[chip, expiresSoon && 'border-amber-400/30! text-amber-300! light:border-amber-200! light:text-amber-700!']">
              <Clock :size="12" /> {{ expiryLabel }}
            </span>
          </div>
        </div>
      </div>

      <div class="flex shrink-0 gap-2 sm:flex-col-reverse md:flex-row">
        <button
          type="button"
          class="flex-1 cursor-pointer rounded-full border border-white/10 px-4 py-2 text-[13px] font-semibold text-white/70 transition-colors hover:bg-white/8 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none light:border-slate-200 light:text-slate-600 light:hover:bg-slate-100 light:hover:text-slate-900"
          :disabled="busy"
          @click="$emit('decline', invite)"
        >
          {{ t('Decline') }}
        </button>
        <button
          type="button"
          class="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-linear-to-br from-brand-500 to-brand-700 px-4 py-2 text-[13px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(14,124,90,0.9)] transition-transform hover:scale-[1.03] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 sm:flex-none"
          :disabled="busy"
          @click="$emit('accept', invite)"
        >
          <Loader2 v-if="busy" :size="14" class="animate-spin" /><Check v-else :size="14" /> {{ t('Join group') }}
        </button>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { BookOpen, Check, Clock, Loader2 } from 'lucide-vue-next'
import type { ChatInvite } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'

/** An invite to a study group: who asked, for which course, how long it stays open; join or decline. */
const props = defineProps<{
  invite: ChatInvite
  busy?: boolean
}>()

defineEmits<{
  (e: 'accept' | 'decline', invite: ChatInvite): void
}>()

const { t } = useT()

const chip = 'inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/60 light:border-slate-200 light:bg-slate-50 light:text-slate-600'

const daysLeft = computed(() => Math.ceil((new Date(props.invite.expiresAt).getTime() - Date.now()) / 86_400_000))
const expiresSoon = computed(() => daysLeft.value <= 1)
const expiryLabel = computed(() => {
  if (daysLeft.value <= 0) return t('Expires today')
  if (daysLeft.value === 1) return t('Expires tomorrow')
  return t('Expires in {count} days', { count: daysLeft.value })
})
</script>
