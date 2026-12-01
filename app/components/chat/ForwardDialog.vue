<template>
  <ChatDialog :is-open="message !== null" :title="t('Forward message')" :description="t('Send a copy to up to 5 of your conversations.')" wide @close="$emit('close')">
    <div class="flex flex-col gap-4">
      <div v-if="message" class="rounded-xl border-l-[3px] border-brand-400 bg-white/5 px-3 py-2 text-[13px] light:bg-slate-50">
        <p class="font-semibold text-brand-300 light:text-brand-700">{{ (message.forwardedFrom ?? message.sender)?.name ?? t('Deleted user') }}</p>
        <p class="line-clamp-3 text-slate-300 light:text-slate-600">{{ t(previewOf(message)) }}</p>
      </div>
      <ConversationPicker v-model="picked" :max="5" :exclude-ids="message ? [message.conversationId] : []" />
    </div>

    <template #footer>
      <button type="button" :class="neutralAction" class="px-4! py-2!" @click="$emit('close')">{{ t('Cancel') }}</button>
      <button type="button" :class="primaryButton" :disabled="busy || !picked.length" @click="forward">
        <Loader2 v-if="busy" :size="15" class="animate-spin" /><Forward v-else :size="15" />
        {{ picked.length > 1 ? t('Forward to {count} chats', { count: picked.length }) : t('Forward') }}
      </button>
    </template>
  </ChatDialog>
</template>

<script setup lang="ts">
import { Forward, Loader2 } from 'lucide-vue-next'
import type { PendingChatMessage } from '~/types/chat'
import ChatDialog from '~/components/chat/ChatDialog.vue'
import ConversationPicker from '~/components/chat/ConversationPicker.vue'
import { useAppToast } from '~/composables/useAppToast'
import { previewOf, useChat } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { neutralAction, primaryButton } from '~/utils/ui'

/** Forwards a message, files included, into a few of my other conversations. */
const props = defineProps<{
  message: PendingChatMessage | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useT()
const toast = useAppToast()
const api = useChatApi()
const chat = useChat()
const picked = ref<number[]>([])
const busy = ref(false)

async function forward() {
  if (!props.message || !picked.value.length) return
  busy.value = true
  try {
    const sent = await api.forwardMessage(props.message.id, picked.value)
    // The live events bring them too; this keeps the list right if they're slow
    sent.forEach(message => chat.upsertMessage(message))
    toast.success(sent.length > 1 ? t('Forwarded to {count} chats', { count: sent.length }) : t('Forwarded'))
    emit('close')
  } catch (err) {
    toast.error(t('Not forwarded'), getErrorMessage(err, t('Unable to forward the message')))
  } finally {
    busy.value = false
  }
}

watch(() => props.message, () => { picked.value = [] })
</script>
