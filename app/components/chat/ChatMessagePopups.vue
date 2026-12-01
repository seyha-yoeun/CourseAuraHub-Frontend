<template>
  <Teleport to="body">
    <!-- Bottom right, newest nearest the corner; lifted while a toast is showing there so they don't overlap -->
    <section
      class="pointer-events-none fixed right-3 left-3 z-95 flex flex-col-reverse items-end gap-2 transition-[bottom] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:right-4 sm:left-auto sm:w-88 motion-reduce:transition-none"
      :class="toastShowing ? 'bottom-28' : 'bottom-4'"
      :aria-label="t('New messages')"
      aria-live="polite"
    >
      <TransitionGroup
        enter-active-class="transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
        leave-active-class="transition-[opacity,transform] duration-200 ease-in motion-reduce:transition-none"
        enter-from-class="opacity-0 translate-y-4 scale-95"
        leave-to-class="opacity-0 translate-x-8"
        move-class="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
      >
        <article
          v-for="popup in popups"
          :key="popup.conversationId"
          class="pointer-events-auto relative w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/95 shadow-[0_18px_44px_-12px_rgba(0,0,0,0.75)] backdrop-blur-xl light:border-slate-200 light:bg-white/97 light:shadow-[0_18px_44px_-12px_rgba(11,31,23,0.28)]"
          @mouseenter="pause(popup)"
          @mouseleave="resume(popup)"
          @focusin="pause(popup)"
          @focusout="onFocusOut(popup, $event)"
          @keydown.esc="dismiss(popup)"
        >
          <button
            type="button"
            class="flex w-full cursor-pointer items-start gap-3 p-3 pr-9 text-left transition-colors hover:bg-white/4 focus-visible:bg-white/6 focus-visible:outline-none light:hover:bg-slate-50 light:focus-visible:bg-slate-50"
            :aria-label="t('Open the conversation with {name}', { name: popup.title })"
            @click="open(popup)"
          >
            <ChatAvatar :person="popup.sender" size="md" />
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-1.5">
                <span class="truncate text-[13px] font-bold text-slate-50 light:text-slate-900">{{ popup.title }}</span>
                <span
                  v-if="popup.count > 1"
                  :key="popup.count"
                  class="chat-reaction-pop shrink-0 rounded-full bg-brand-500 px-1.5 py-px text-[10px] font-bold text-white tabular-nums"
                >{{ popup.count }}</span>
              </span>
              <span v-if="popup.context" class="flex items-center gap-1 truncate text-[11px] text-white/45 light:text-slate-500">
                <Users :size="11" class="shrink-0" /> <span class="truncate">{{ popup.context }}</span>
              </span>
              <span class="mt-0.5 line-clamp-2 text-[13px] leading-snug text-white/75 light:text-slate-600">{{ popup.preview }}</span>
            </span>
          </button>

          <button
            type="button"
            class="absolute top-2 right-2 flex size-7 cursor-pointer items-center justify-center rounded-full text-white/45 transition-colors hover:bg-white/10 hover:text-white light:text-slate-400 light:hover:bg-slate-100 light:hover:text-slate-700"
            :aria-label="t('Dismiss')"
            @click="dismiss(popup)"
          >
            <X :size="14" />
          </button>

          <!-- Answer without leaving the page -->
          <form v-if="popup.canReply" class="flex items-center gap-2 border-t border-white/8 px-3 py-2 light:border-slate-200" @submit.prevent="reply(popup)">
            <input
              v-model="popup.draft"
              type="text"
              maxlength="4000"
              :placeholder="t('Reply…')"
              :aria-label="t('Reply to {name}', { name: popup.title })"
              class="h-8 min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-3 text-[13px] text-slate-100 outline-none transition-colors placeholder:text-white/30 focus:border-brand-500/50 light:border-slate-200 light:bg-slate-50 light:text-slate-900 light:placeholder:text-slate-400 light:focus:border-brand-500"
            >
            <button
              type="submit"
              class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-brand-700 text-white transition-[transform,opacity] hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
              :disabled="!popup.draft.trim() || popup.sending"
              :aria-label="t('Send')"
            >
              <Loader2 v-if="popup.sending" :size="14" class="animate-spin" />
              <SendHorizontal v-else :size="14" />
            </button>
          </form>

          <!-- Time left before it goes; restarts with each new message, holds while hovered -->
          <span
            :key="popup.seq"
            class="chat-popup-timer absolute bottom-0 left-0 h-0.5 w-full origin-left bg-brand-400/70"
            :style="{ animationDuration: `${DURATION_MS}ms`, animationPlayState: popup.paused ? 'paused' : 'running' }"
            aria-hidden="true"
          />
        </article>
      </TransitionGroup>
    </section>
  </Teleport>
</template>

<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { Loader2, SendHorizontal, Users, X } from 'lucide-vue-next'
import type { ChatMessage, ChatPerson } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import { useAppToast } from '~/composables/useAppToast'
import { newClientId, previewOf, useChat } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'

const DURATION_MS = 7000
const MAX_POPUPS = 3

interface Popup {
  conversationId: number
  // Changes with every message, restarting the timer bar
  seq: number
  sender: ChatPerson | null
  title: string
  // The group a message was sent in
  context: string | null
  preview: string
  count: number
  canReply: boolean
  draft: string
  sending: boolean
  paused: boolean
  remaining: number
  startedAt: number
  timer: ReturnType<typeof setTimeout> | null
}

/**
 * New messages that arrive while you're elsewhere in the app, in the bottom-right corner: who wrote, a preview, a
 * quick reply, and a click to open the conversation. Muted conversations and course channels stay quiet, and nothing shows for the
 * conversation you're reading, or on the chat page on wide screens, where the list already shows it.
 */
const { t } = useT()
const route = useRoute()
const chat = useChat()
const api = useChatApi()
const toast = useAppToast()
const wide = useMediaQuery('(min-width: 1024px)')

const popups = ref<Popup[]>([])
// The app's toasts share the bottom-right corner
const { toasts } = useToast()
const toastShowing = computed(() => toasts.value.length > 0)

watch(() => chat.incoming.value?.seq, () => {
  const message = chat.incoming.value?.message
  if (message && shouldShow(message)) show(message)
})

function shouldShow(message: ChatMessage) {
  const conversation = chat.findConversation(message.conversationId)
  // Being @mentioned gets through a muted conversation and a course chat
  if (!chat.mentionsMe(message) && (conversation?.muted || conversation?.type === 'course')) return false
  const reading = chat.activeId.value === message.conversationId && document.visibilityState === 'visible'
  if (reading) return false
  return !listOnScreen(route.path)
}

/** The chat page shows the conversation list beside the thread on wide screens. */
function listOnScreen(path: string) {
  return wide.value && (path === '/chat' || /^\/chat\/\d+/.test(path))
}

function show(message: ChatMessage) {
  const conversation = chat.findConversation(message.conversationId)
  const sender = message.sender
  const name = conversation?.type === 'support' ? t('Support') : sender?.name ?? conversation?.title ?? t('New message')
  const title = chat.mentionsMe(message) ? t('{name} mentioned you', { name }) : name
  const existing = popups.value.find(popup => popup.conversationId === message.conversationId)
  const popup: Popup = existing ?? reactive<Popup>({
    conversationId: message.conversationId,
    seq: 0,
    sender,
    title,
    context: null,
    preview: '',
    count: 0,
    canReply: false,
    draft: '',
    sending: false,
    paused: false,
    remaining: DURATION_MS,
    startedAt: 0,
    timer: null,
  })
  popup.seq = chat.incoming.value?.seq ?? popup.seq + 1
  popup.sender = sender
  popup.title = title
  popup.context = conversation?.type === 'group' || conversation?.type === 'course' ? conversation.title : null
  popup.preview = t(previewOf(message))
  popup.count += 1
  popup.canReply = Boolean(conversation?.canSend)
  // Newest on top; the oldest goes when there are too many
  popups.value = [popup, ...popups.value.filter(item => item !== popup)]
  popups.value.slice(MAX_POPUPS).forEach(dismiss)
  restart(popup)
}

function restart(popup: Popup) {
  clear(popup)
  popup.remaining = DURATION_MS
  if (!popup.paused) schedule(popup)
}

function schedule(popup: Popup) {
  popup.startedAt = Date.now()
  popup.timer = setTimeout(() => dismiss(popup), popup.remaining)
}

function clear(popup: Popup) {
  if (popup.timer) clearTimeout(popup.timer)
  popup.timer = null
}

function pause(popup: Popup) {
  if (popup.paused) return
  popup.paused = true
  if (popup.timer) popup.remaining = Math.max(1500, popup.remaining - (Date.now() - popup.startedAt))
  clear(popup)
}

function resume(popup: Popup) {
  // Keeps waiting while you type a reply
  if (!popup.paused || popup.draft.trim()) return
  popup.paused = false
  schedule(popup)
}

function onFocusOut(popup: Popup, event: FocusEvent) {
  const card = event.currentTarget as HTMLElement
  if (!card.contains(event.relatedTarget as Node | null)) resume(popup)
}

function dismiss(popup: Popup) {
  clear(popup)
  popups.value = popups.value.filter(item => item !== popup)
}

async function open(popup: Popup) {
  dismiss(popup)
  await navigateTo(`/chat/${popup.conversationId}`)
}

async function reply(popup: Popup) {
  const body = popup.draft.trim()
  if (!body || popup.sending) return
  popup.sending = true
  try {
    chat.upsertMessage(await api.sendMessage(popup.conversationId, { clientMessageId: newClientId(), body }))
    dismiss(popup)
    toast.success(t('Reply sent'))
    // Sending marks the conversation read on the server
    chat.refreshConversation(popup.conversationId)
    chat.loadUnread()
  } catch (err) {
    toast.error(t('Message not sent'), getErrorMessage(err, t('Unable to send the message')))
  } finally {
    popup.sending = false
  }
}

// Leaving for the chat page on a wide screen: the list takes over
watch(() => route.path, (path) => {
  if (listOnScreen(path)) popups.value.forEach(dismiss)
})

onBeforeUnmount(() => popups.value.forEach(clear))
</script>
