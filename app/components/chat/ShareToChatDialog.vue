<template>
  <ChatDialog :is-open="isOpen" :title="t('Share to chat')" :description="t('Send a link to up to 5 of your conversations.')" wide @close="$emit('close')">
    <div class="flex flex-col gap-4">
      <ChatLinkCard v-if="link" :link="link" class="max-w-full!" />
      <div>
        <label :class="labelClass" for="share-note">{{ t('Add a note (optional)') }}</label>
        <textarea id="share-note" v-model="note" rows="2" maxlength="1000" :placeholder="t('Worth a look for the exam…')" :class="inputClass" class="resize-none" />
      </div>
      <ConversationPicker v-model="picked" :max="5" />
    </div>

    <template #footer>
      <button type="button" :class="neutralAction" class="px-4! py-2!" @click="$emit('close')">{{ t('Cancel') }}</button>
      <button type="button" :class="primaryButton" :disabled="busy || !picked.length" @click="share">
        <Loader2 v-if="busy" :size="15" class="animate-spin" /><SendHorizontal v-else :size="15" />
        {{ picked.length > 1 ? t('Send to {count} chats', { count: picked.length }) : t('Send') }}
      </button>
    </template>
  </ChatDialog>
</template>

<script setup lang="ts">
import { Loader2, SendHorizontal } from 'lucide-vue-next'
import ChatDialog from '~/components/chat/ChatDialog.vue'
import ChatLinkCard from '~/components/chat/ChatLinkCard.vue'
import ConversationPicker from '~/components/chat/ConversationPicker.vue'
import { useAppToast } from '~/composables/useAppToast'
import { newClientId } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { appOrigins, parseAppLink } from '~/utils/chatLinks'
import { getErrorMessage } from '~/utils/apiError'
import { inputClass, labelClass, neutralAction, primaryButton } from '~/utils/ui'

/** Sends a link to a course, lesson or learning path into a few chats, where it shows as a card. */
const props = defineProps<{
  isOpen: boolean
  // A full link to a page of this app
  url: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useT()
const toast = useAppToast()
const api = useChatApi()
const config = useRuntimeConfig()
const note = ref('')
const picked = ref<number[]>([])
const busy = ref(false)

const link = computed(() => parseAppLink(props.url, appOrigins(config.public.siteUrl as string | undefined)))

async function share() {
  if (!picked.value.length) return
  busy.value = true
  const body = note.value.trim() ? `${note.value.trim()}\n${props.url}` : props.url
  const results = await Promise.allSettled(picked.value.map(id =>
    api.sendMessage(id, { clientMessageId: newClientId(), body })))
  busy.value = false
  const sent = results.filter(result => result.status === 'fulfilled').length
  const failure = results.find(result => result.status === 'rejected')
  if (sent) {
    toast.success(sent > 1 ? t('Shared to {count} chats', { count: sent }) : t('Shared'))
    emit('close')
  }
  if (failure) {
    toast.error(sent ? t('Not sent to every chat') : t('Not shared'), getErrorMessage(failure.reason, t('Unable to send the message')))
  }
}

watch(() => props.isOpen, (open) => {
  if (!open) return
  note.value = ''
  picked.value = []
})
</script>
