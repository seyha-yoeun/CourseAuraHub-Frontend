<template>
  <div class="flex flex-wrap items-center gap-2">
    <button type="button" :class="buttonClass" :disabled="opening" @click="openChannel">
      <Loader2 v-if="opening" :size="13" class="animate-spin" /><MessagesSquare v-else :size="13" />
      {{ t('Course chat') }}
    </button>
    <NuxtLink v-if="groups" :to="`/chat?new=group&course=${encodeURIComponent(slug)}`" :class="buttonClass">
      <Users :size="13" /> {{ t('Study groups') }}
    </NuxtLink>
    <button type="button" :class="buttonClass" :title="lessonId ? t('Share this lesson to a chat') : t('Share this course to a chat')" @click="sharing = true">
      <Share2 :size="13" /> {{ t('Share') }}
    </button>
    <ShareToChatDialog :is-open="sharing" :url="shareUrl" @close="sharing = false" />
  </div>
</template>

<script setup lang="ts">
import { Loader2, MessagesSquare, Share2, Users } from 'lucide-vue-next'
import ShareToChatDialog from '~/components/chat/ShareToChatDialog.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useChat } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'

/** Opens a course's chat channel, optionally starts a study group in it, and shares the course or lesson to chats. */
const props = withDefaults(defineProps<{
  slug: string
  groups?: boolean
  // The lesson open on the page, shared instead of the course
  lessonId?: number | null
}>(), {
  groups: true,
  lessonId: null,
})

const { t } = useT()
const toast = useAppToast()
const chat = useChat()
const api = useChatApi()
const opening = ref(false)
const sharing = ref(false)

// A full link, so it shows as a card in chat
const shareUrl = computed(() => {
  const origin = import.meta.client ? window.location.origin : ''
  return props.lessonId
    ? `${origin}/learn/${encodeURIComponent(props.slug)}?lesson=${props.lessonId}`
    : `${origin}/courses/${encodeURIComponent(props.slug)}`
})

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
