<template>
  <div class="flex flex-wrap items-center gap-2">
    <button type="button" :class="buttonClass" :disabled="opening" @click="openChannel">
      <Loader2 v-if="opening" :size="13" class="animate-spin" /><MessagesSquare v-else :size="13" />
      {{ t('Course chat') }}
    </button>
    <NuxtLink v-if="groups" :to="`/chat?new=group&course=${encodeURIComponent(slug)}`" :class="buttonClass">
      <Users :size="13" /> {{ t('Study groups') }}
    </NuxtLink>
  </div>
</template>

<script setup lang="ts">
import { Loader2, MessagesSquare, Users } from 'lucide-vue-next'
import { useAppToast } from '~/composables/useAppToast'
import { useChat } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'

/** Opens a course's chat channel, and optionally starts a study group in it. */
const props = withDefaults(defineProps<{
  slug: string
  groups?: boolean
}>(), {
  groups: true,
})

const { t } = useT()
const toast = useAppToast()
const chat = useChat()
const api = useChatApi()
const opening = ref(false)

const buttonClass = 'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 no-underline transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 light:border-slate-200 light:bg-slate-100 light:text-slate-700'

async function openChannel() {
  opening.value = true
  try {
    const conversation = await api.courseChannel(props.slug)
    chat.upsertConversation(conversation)
    await navigateTo(`/chat/${conversation.id}`)
  } catch (err) {
    toast.error(t('Unable to open the course chat'), getErrorMessage(err, t('Try again in a moment')))
  } finally {
    opening.value = false
  }
}
</script>
