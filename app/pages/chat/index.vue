<template>
  <ChatLayout>
    <template #default="{ openNew }">
      <div class="chat-wallpaper flex flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-6 py-10 text-center">
        <!-- Two drifting bubbles: the chat in miniature -->
        <div class="relative h-24 w-32" aria-hidden="true">
          <div class="chat-float absolute top-1 left-0 flex h-11 w-20 items-center gap-1 rounded-[18px] rounded-bl-md border border-white/10 bg-white/10 px-3 shadow-lg backdrop-blur light:border-slate-200 light:bg-white">
            <span v-for="n in 3" :key="n" class="chat-typing-dot size-1.5 rounded-full bg-white/50 light:bg-slate-400" :style="{ animationDelay: `${(n - 1) * 160}ms` }" />
          </div>
          <div class="chat-float chat-bubble-mine absolute right-0 bottom-0 flex h-11 w-22 items-center justify-center rounded-[18px] rounded-br-md text-xl [animation-delay:1.2s]">
            👋
          </div>
        </div>

        <div>
          <h2 class="text-xl font-extrabold tracking-tight text-slate-50 light:text-slate-900">{{ t('Your messages') }}</h2>
          <p class="mx-auto mt-1.5 max-w-sm text-[13px] text-white/50 light:text-slate-500">
            {{ t('Pick a conversation, or start one with a classmate, a study group or your instructor.') }}
          </p>
          <p v-if="chat.unreadTotal.value" class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-500/12 px-3 py-1 text-xs font-semibold text-brand-300 light:bg-brand-50 light:text-brand-700">
            <span class="size-1.5 rounded-full bg-brand-400" aria-hidden="true" />
            {{ t('{count} unread', { count: chat.unreadTotal.value }) }}
          </p>
        </div>

        <!-- What you can start from here -->
        <div class="grid w-full max-w-2xl gap-3 sm:grid-cols-3">
          <button
            v-for="action in actions"
            :key="action.mode"
            type="button"
            class="group flex cursor-pointer flex-col items-start gap-3 rounded-2xl border border-white/10 bg-white/4 p-4 text-left backdrop-blur-sm transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-brand-500/40 hover:bg-white/7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 light:border-slate-200 light:bg-white/90 light:hover:border-brand-300 light:hover:bg-white motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            @click="openNew(null, action.mode)"
          >
            <span class="flex size-10 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110 motion-reduce:group-hover:scale-100" :class="action.tone">
              <component :is="action.icon" :size="19" />
            </span>
            <span>
              <span class="block text-[13.5px] font-bold text-slate-100 light:text-slate-900">{{ t(action.title) }}</span>
              <span class="mt-0.5 block text-xs text-white/50 light:text-slate-500">{{ t(action.hint) }}</span>
            </span>
          </button>
        </div>

        <button
          v-if="!auth.isAdmin"
          type="button"
          class="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-white/55 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-50 light:text-slate-500 light:hover:text-slate-900"
          :disabled="opening"
          @click="openSupport"
        >
          <Loader2 v-if="opening" :size="14" class="animate-spin" /><LifeBuoy v-else :size="14" />
          {{ t('Need help? Chat with support') }}
        </button>
      </div>
    </template>
  </ChatLayout>
</template>

<script setup lang="ts">
import { BookOpen, LifeBuoy, Loader2, MessageCircle, Users } from 'lucide-vue-next'
import ChatLayout from '~/components/chat/ChatLayout.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useAuthStore } from '~/composables/useAuth'
import { useChat } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'

const { t } = useT()
useHead({ title: () => t('Messages') })

const auth = useAuthStore()
const route = useRoute()
const chat = useChat()
const api = useChatApi()
const toast = useAppToast()
const opening = ref(false)

const actions: { mode: 'direct' | 'group' | 'course', title: string, hint: string, icon: typeof Users, tone: string }[] = [
  { mode: 'direct', title: 'Message someone', hint: 'A classmate or your instructor', icon: MessageCircle, tone: 'bg-brand-500/15 text-brand-300 light:bg-brand-50 light:text-brand-700' },
  { mode: 'group', title: 'Start a study group', hint: 'Invite people from a course', icon: Users, tone: 'bg-violet-400/15 text-violet-300 light:bg-violet-50 light:text-violet-700' },
  { mode: 'course', title: 'Open a course chat', hint: 'Everyone in the course', icon: BookOpen, tone: 'bg-blue-400/15 text-blue-300 light:bg-blue-50 light:text-blue-700' },
]

// /chat?support=1 (from the Support Center) opens the support conversation straight away
onMounted(() => {
  if (route.query.support === '1' && !auth.isAdmin) openSupport()
})

async function openSupport() {
  opening.value = true
  try {
    const conversation = await api.openSupport()
    chat.upsertConversation(conversation)
    await navigateTo(`/chat/${conversation.id}`)
  } catch (err) {
    toast.error(t('Unable to open support chat'), getErrorMessage(err, t('Try again in a moment')))
  } finally {
    opening.value = false
  }
}
</script>
