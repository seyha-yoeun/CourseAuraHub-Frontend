<template>
  <div class="flex h-[calc(100dvh-6rem)] min-h-115 overflow-hidden rounded-[18px] border border-white/10 bg-white/3 sm:h-[calc(100dvh-7rem)] lg:h-[calc(100dvh-8rem)] light:border-slate-200 light:bg-white">
    <ChatThread v-if="conversationId" :key="`${conversationId}-${version}`" :conversation-id="conversationId" back-to="/admin/chat/support" class="flex-1">
      <template #actions="{ conversation }">
        <NuxtLink to="/admin/chat/support" :class="neutralAction" class="mr-1 hidden no-underline lg:inline-block">Inbox</NuxtLink>
        <button v-if="conversation.status === 'open'" type="button" :class="dangerAction" :disabled="closing" @click="closeOpen = true">
          Close conversation
        </button>
      </template>
    </ChatThread>

    <PromptModal
      :is-open="closeOpen"
      title="Close this support conversation?"
      description="It becomes read-only. The user can start a new one whenever they need help again."
      confirm-label="Close conversation"
      tone="danger"
      :show-input="false"
      :loading="closing"
      @close="closeOpen = false"
      @confirm="close"
    />
  </div>
</template>

<script setup lang="ts">
import ChatThread from '~/components/chat/ChatThread.vue'
import PromptModal from '~/components/shared/PromptModal.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { dangerAction, neutralAction } from '~/utils/ui'

definePageMeta({ requiresAdmin: true })
useHead({ title: 'Support conversation' })

const route = useRoute()
const api = useChatApi()
const toast = useAppToast()
const closeOpen = ref(false)
const closing = ref(false)
// Bumped after closing, so the thread reloads as read-only
const version = ref(0)

const conversationId = computed(() => {
  const id = Number(route.params.id)
  return Number.isInteger(id) && id > 0 ? id : 0
})

async function close() {
  closing.value = true
  try {
    await api.closeSupport(conversationId.value)
    closeOpen.value = false
    version.value += 1
    toast.success('Conversation closed')
  } catch (err) {
    toast.error('Not closed', getErrorMessage(err, 'Unable to close the conversation'))
  } finally {
    closing.value = false
  }
}
</script>
