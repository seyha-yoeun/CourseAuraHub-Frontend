<template>
  <ChatLayout :active-id="conversationId" thread-open>
    <ChatThread v-if="conversationId" :key="conversationId" :conversation-id="conversationId" />
  </ChatLayout>
</template>

<script setup lang="ts">
import ChatLayout from '~/components/chat/ChatLayout.vue'
import ChatThread from '~/components/chat/ChatThread.vue'
import { useChat } from '~/composables/useChat'

const { t } = useT()
const route = useRoute()
const chat = useChat()

const conversationId = computed(() => {
  const id = Number(route.params.id)
  return Number.isInteger(id) && id > 0 ? id : 0
})

useHead({ title: () => chat.findConversation(conversationId.value)?.title ?? t('Messages') })
</script>
