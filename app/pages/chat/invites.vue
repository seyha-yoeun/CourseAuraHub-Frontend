<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-5">
    <div>
      <NuxtLink to="/chat" class="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-300 no-underline light:text-brand-700">
        <ArrowLeft :size="15" /> {{ t('Back to messages') }}
      </NuxtLink>
      <div class="mt-3 flex items-center gap-3">
        <span class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-violet-400/25 to-brand-500/25 text-violet-200 light:from-violet-100 light:to-brand-100 light:text-violet-700">
          <MailPlus :size="20" />
        </span>
        <div class="min-w-0">
          <h1 class="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-slate-50 sm:text-[26px] light:text-slate-900">
            {{ t('Group invites') }}
            <span v-if="chat.invites.value.length" class="rounded-full bg-brand-500 px-2 py-0.5 text-xs font-bold text-white tabular-nums">{{ chat.invites.value.length }}</span>
          </h1>
          <p class="mt-0.5 text-[13px] text-white/45 light:text-slate-500">{{ t('Study groups you were invited to. Nobody joins a group without accepting.') }}</p>
        </div>
      </div>
    </div>

    <div v-if="loading" class="flex flex-col gap-3">
      <div v-for="n in 3" :key="n" class="h-28 animate-pulse rounded-[18px] bg-white/5 light:bg-slate-100" />
    </div>
    <div v-else-if="!chat.invites.value.length" :class="emptyBox" class="flex flex-col items-center gap-2">
      <span class="flex size-12 items-center justify-center rounded-2xl bg-white/5 text-white/40 light:bg-slate-100 light:text-slate-400">
        <Inbox :size="22" />
      </span>
      <p class="font-semibold text-slate-200 light:text-slate-700">{{ t('No open invites right now.') }}</p>
      <p class="text-xs">{{ t('When someone invites you to a study group, it shows up here.') }}</p>
    </div>
    <!-- Cards slide away as you answer them -->
    <TransitionGroup
      v-else
      tag="div"
      class="relative flex flex-col gap-3"
      enter-active-class="transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none"
      leave-active-class="absolute inset-x-0 transition-[opacity,transform] duration-250 ease-in motion-reduce:transition-none"
      enter-from-class="opacity-0 translate-y-2"
      leave-to-class="opacity-0 translate-x-8"
      move-class="transition-transform duration-300 ease-out motion-reduce:transition-none"
    >
      <InviteCard
        v-for="invite in chat.invites.value"
        :key="invite.id"
        :invite="invite"
        :busy="busyId === invite.id"
        @accept="accept"
        @decline="decline"
      />
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, Inbox, MailPlus } from 'lucide-vue-next'
import type { ChatInvite } from '~/types/chat'
import InviteCard from '~/components/chat/InviteCard.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useChat } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { emptyBox } from '~/utils/ui'

const { t } = useT()
useHead({ title: () => t('Group invites') })

const chat = useChat()
const api = useChatApi()
const toast = useAppToast()
const loading = ref(true)
const busyId = ref<number | null>(null)

async function accept(invite: ChatInvite) {
  busyId.value = invite.id
  try {
    const conversation = await api.acceptInvite(invite.id)
    chat.invites.value = chat.invites.value.filter(item => item.id !== invite.id)
    chat.upsertConversation(conversation)
    toast.success(t('You joined the group'))
    await navigateTo(`/chat/${conversation.id}`)
  } catch (err) {
    // Expired, full, archived or the inviter lost their rights: the reason comes from the server
    toast.error(t('Unable to join'), getErrorMessage(err, t('This invite is no longer open')))
    await chat.loadInvites()
  } finally {
    busyId.value = null
  }
}

async function decline(invite: ChatInvite) {
  busyId.value = invite.id
  try {
    await api.declineInvite(invite.id)
    chat.invites.value = chat.invites.value.filter(item => item.id !== invite.id)
  } catch (err) {
    toast.error(t('Not declined'), getErrorMessage(err, t('Unable to decline the invite')))
  } finally {
    busyId.value = null
  }
}

onMounted(async () => {
  await chat.loadInvites()
  loading.value = false
})
</script>
