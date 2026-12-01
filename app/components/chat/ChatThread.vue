<template>
  <div
    class="relative flex h-full min-h-0 flex-col"
    @dragenter.prevent="onDragEnter"
    @dragover.prevent="onDragOver"
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <!-- Shown while files are dragged over the thread -->
    <Transition
      enter-active-class="transition-opacity duration-150 motion-reduce:transition-none"
      leave-active-class="transition-opacity duration-150 motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-if="dragging"
        class="pointer-events-none absolute inset-2 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-400 bg-zinc-950/85 text-center backdrop-blur-sm light:bg-white/90"
      >
        <Upload :size="28" class="text-brand-300 light:text-brand-600" />
        <p class="text-sm font-bold text-slate-100 light:text-slate-900">{{ t('Drop files to send') }}</p>
        <p class="text-xs text-white/55 light:text-slate-500">{{ t('Images (JPEG, PNG, WEBP) or PDF, up to 25 MB each') }}</p>
      </div>
    </Transition>

    <div v-if="loadFailed" class="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-[13px] text-white/50 light:text-slate-500">
      <MessageCircleOff :size="28" />
      <p>{{ t("This conversation isn't available. It may have ended, or you're no longer a member.") }}</p>
      <NuxtLink :to="backTo" :class="neutralAction" class="no-underline">{{ t('Back to messages') }}</NuxtLink>
    </div>

    <template v-else-if="conversation">
      <header class="relative z-10 flex items-center gap-3 border-b border-white/8 bg-white/2 px-3 py-2.5 sm:px-4 light:border-slate-200 light:bg-white">
        <NuxtLink :to="backTo" class="rounded-lg p-1.5 text-white/60 hover:bg-white/8 lg:hidden light:text-slate-500 light:hover:bg-slate-100" :aria-label="t('Back to messages')">
          <ArrowLeft :size="18" />
        </NuxtLink>
        <ChatAvatar :person="conversation.peer" :type="conversation.type" :online="peerOnline" />
        <div class="min-w-0 flex-1">
          <h2 class="truncate text-[15px] font-bold text-slate-50 light:text-slate-900">{{ title }}</h2>
          <p class="flex min-w-0 items-center gap-1.5 text-xs text-white/45 light:text-slate-500">
            <span v-if="presenceText" class="shrink-0" :class="peerOnline && 'font-semibold text-emerald-300 light:text-emerald-600'">{{ presenceText }}</span>
            <span v-if="presenceText && subtitle" aria-hidden="true">·</span>
            <span class="truncate">{{ subtitle }}</span>
          </p>
        </div>
        <div class="flex items-center gap-1">
          <slot name="actions" :conversation="conversation" />
          <button
            type="button"
            :class="[iconButton, searchOpen && 'bg-white/8 text-white light:bg-slate-100 light:text-slate-900']"
            :title="t('Search in this conversation')"
            :aria-label="t('Search in this conversation')"
            :aria-expanded="searchOpen"
            @click="searchOpen = !searchOpen"
          >
            <Search :size="17" />
          </button>
          <button
            v-if="conversation.type === 'group'"
            type="button"
            :class="iconButton"
            :title="t('Group details')"
            :aria-label="t('Group details')"
            @click="detailsOpen = true"
          >
            <Users :size="17" />
          </button>
          <button
            v-if="conversation.myRole"
            type="button"
            :class="iconButton"
            :title="conversation.muted ? t('Unmute') : t('Mute')"
            :aria-label="conversation.muted ? t('Unmute') : t('Mute')"
            @click="toggleMute"
          >
            <BellOff v-if="conversation.muted" :size="17" /><Bell v-else :size="17" />
          </button>
          <!-- Block and hide are rarer: they live in this menu -->
          <button
            v-if="headerMenuItems.length"
            type="button"
            data-menu-trigger
            :class="[iconButton, headerMenu && 'bg-white/8 text-white light:bg-slate-100 light:text-slate-900']"
            :title="t('More')"
            :aria-label="t('Conversation actions')"
            aria-haspopup="menu"
            :aria-expanded="Boolean(headerMenu)"
            @click="toggleHeaderMenu"
          >
            <MoreVertical :size="17" />
          </button>
        </div>
      </header>

      <!-- Pinned messages: the current one, a click jumps to it and moves on to the next -->
      <div v-if="pins.length" class="relative z-10 border-b border-white/8 bg-white/2 light:border-slate-200 light:bg-white">
        <div class="flex items-center gap-2 px-3 py-2 sm:px-4">
          <button
            type="button"
            class="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg py-0.5 text-left transition-colors hover:bg-white/4 light:hover:bg-slate-50"
            :aria-label="t('Go to pinned message')"
            @click="openPin"
          >
            <!-- One notch per pin, the current one lit -->
            <span class="flex h-8 w-0.75 shrink-0 flex-col gap-0.5" aria-hidden="true">
              <span
                v-for="(pin, index) in pins"
                :key="pin.messageId"
                class="flex-1 rounded-full transition-colors"
                :class="index === pinIndex ? 'bg-brand-400' : 'bg-white/15 light:bg-slate-300'"
              />
            </span>
            <Pin :size="14" class="shrink-0 rotate-45 text-brand-300 light:text-brand-600" />
            <span class="min-w-0 flex-1">
              <span class="block text-[11px] font-semibold text-brand-300 light:text-brand-700">
                {{ pins.length > 1 ? t('Pinned message {index} of {count}', { index: pinIndex + 1, count: pins.length }) : t('Pinned message') }}
              </span>
              <span v-if="currentPin" class="block truncate text-xs text-white/70 light:text-slate-700">
                <span v-if="currentPin.sender" class="font-semibold">{{ currentPin.sender.name }}: </span>{{ t(currentPin.preview) }}
              </span>
            </span>
          </button>
          <button
            type="button"
            :class="[iconButton, pinsOpen && 'bg-white/8 text-white light:bg-slate-100 light:text-slate-900']"
            :title="t('All pinned messages')"
            :aria-label="t('All pinned messages')"
            :aria-expanded="pinsOpen"
            @click="pinsOpen = !pinsOpen"
          >
            <ListIcon :size="16" />
          </button>
        </div>

        <template v-if="pinsOpen">
          <div class="fixed inset-0 z-10" aria-hidden="true" @click="pinsOpen = false" />
          <ul
            class="absolute inset-x-3 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-white/10 bg-zinc-900/98 p-1 shadow-[0_18px_40px_-8px_rgba(0,0,0,0.7)] backdrop-blur-xl light:border-slate-200 light:bg-white light:shadow-[0_18px_40px_-8px_rgba(15,23,42,0.2)]"
            :aria-label="t('All pinned messages')"
            @keydown.esc="pinsOpen = false"
          >
            <li v-for="pin in pins" :key="pin.messageId" class="flex items-start gap-1 rounded-lg transition-colors hover:bg-white/6 light:hover:bg-slate-50">
              <button type="button" class="min-w-0 flex-1 cursor-pointer px-2.5 py-2 text-left" @click="pinsOpen = false; jumpTo(pin.messageId)">
                <span class="block text-[11px] font-semibold text-slate-200 light:text-slate-800">{{ pin.sender?.name ?? t('Deleted user') }}</span>
                <span class="line-clamp-2 text-xs text-white/65 light:text-slate-600">{{ t(pin.preview) }}</span>
                <span v-if="pin.pinnedBy" class="mt-0.5 block text-[10.5px] text-white/35 light:text-slate-400">{{ t('Pinned by {name}', { name: pin.pinnedBy.name }) }}</span>
              </button>
              <button
                v-if="conversation.canPin"
                type="button"
                :class="iconButton"
                class="mt-1.5 mr-1 p-1.5!"
                :title="t('Unpin')"
                :aria-label="t('Unpin')"
                @click="unpinFromList(pin.messageId)"
              >
                <PinOff :size="14" />
              </button>
            </li>
          </ul>
        </template>
      </div>

      <div class="relative flex min-h-0 flex-1 flex-col">
        <div
          ref="scroller"
          class="chat-wallpaper min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-2 pb-4 [overflow-anchor:none] sm:px-5"
          role="log"
          aria-live="polite"
          :aria-busy="!messagesLoaded || loadingOlder || loadingNewer"
          @scroll.passive="onScroll"
          @load.capture="onMediaLoad"
        >
          <div v-if="!messagesLoaded" class="flex flex-col gap-4 pt-4" aria-hidden="true">
            <div v-for="(width, n) in SKELETON" :key="n" class="flex items-end gap-2" :class="n % 3 === 2 && 'flex-row-reverse'">
              <div v-if="n % 3 !== 2" class="size-8 shrink-0 animate-pulse rounded-full bg-white/6 light:bg-slate-200/70" />
              <div class="h-10 animate-pulse rounded-[20px] bg-white/6 light:bg-slate-200/70" :class="width" />
            </div>
          </div>
          <template v-else>
            <!-- Loads the previous page a screen before the reader reaches the top -->
            <div ref="topSentinel" class="h-px" aria-hidden="true" />
            <p v-if="loadingOlder" class="flex items-center justify-center gap-2 py-2 text-[11px] text-white/45 light:text-slate-500">
              <Loader2 :size="13" class="animate-spin" /> {{ t('Loading earlier messages…') }}
            </p>
            <p v-else-if="!chat.hasOlder.value[conversationId] && items.length" class="pt-3 pb-1 text-center">
              <span class="rounded-full bg-white/5 px-3 py-1 text-[11px] text-white/40 light:bg-white/85 light:text-slate-400">{{ t('This is the beginning of the conversation') }}</span>
            </p>

            <!-- A new conversation: who it's with, and a one-tap hello -->
            <div v-if="!items.length" class="flex flex-col items-center gap-3 px-6 py-14 text-center">
              <ChatAvatar :person="conversation.peer" :type="conversation.type" size="lg" class="ring-4 ring-brand-500/15" />
              <div>
                <p class="text-[15px] font-bold text-slate-100 light:text-slate-900">{{ title }}</p>
                <p class="mt-0.5 text-xs text-white/45 light:text-slate-500">{{ subtitle }}</p>
              </div>
              <p class="text-[13px] text-white/50 light:text-slate-500">{{ t('No messages yet. Say hello!') }}</p>
              <button
                v-if="conversation.canSend"
                type="button"
                class="inline-flex cursor-pointer items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/12 px-4 py-2 text-[13px] font-semibold text-brand-300 transition-[background-color,transform] hover:bg-brand-500/20 active:scale-95 light:border-brand-200 light:bg-brand-50 light:text-brand-700 light:hover:bg-brand-100"
                @click="send('👋', [])"
              >
                <span class="text-lg leading-none" aria-hidden="true">👋</span> {{ t('Say hi') }}
              </button>
            </div>

            <!-- One section per day, so its date pill stays pinned while you scroll through that day -->
            <section v-for="day in days" :key="day.key">
              <div class="pointer-events-none sticky top-2 z-10 my-3 flex justify-center">
                <span class="rounded-full border border-white/10 bg-zinc-900/75 px-3 py-1 text-[11px] font-semibold text-white/60 shadow-sm backdrop-blur-md light:border-slate-200 light:bg-white/90 light:text-slate-500">{{ day.label }}</span>
              </div>
              <div
                v-for="row in day.rows"
                :key="row.key"
                :data-message-id="row.kind === 'message' ? row.message.id : undefined"
              >
                <div v-if="row.kind === 'unread'" data-unread class="my-4 flex items-center gap-3 text-[11px] font-bold text-rose-300 light:text-rose-600">
                  <span class="h-px flex-1 bg-linear-to-r from-transparent to-rose-400/50" />
                  <span class="rounded-full bg-rose-500/12 px-2.5 py-0.5 light:bg-rose-50">{{ t('New messages') }}</span>
                  <span class="h-px flex-1 bg-linear-to-l from-transparent to-rose-400/50" />
                </div>
                <p v-else-if="row.kind === 'time'" class="mt-4 mb-1 text-center text-[11px] font-medium text-white/35 light:text-slate-400">{{ row.label }}</p>
                <div v-else :class="row.position === 'middle' || row.position === 'last' ? 'mt-0.5' : 'mt-3'">
                  <MessageBubble
                    :message="row.message"
                    :position="row.position"
                    :show-sender="conversation.type !== 'direct' && (row.position === 'single' || row.position === 'first')"
                    :show-avatar="row.position === 'single' || row.position === 'last'"
                    :receipt="row.message.id === myNewestId ? receipt : null"
                    :seen-by="conversation.peer"
                    :highlighted="row.message.id === highlightId"
                    :menu-open="menu && menu.message.id === row.message.id ? menu.mode : null"
                    :fresh="freshKeys.has(row.key)"
                    :being-edited="editing?.id === row.message.id"
                    :pinned="pinnedIds.has(row.message.id)"
                    :can-react="canReactTo(row.message)"
                    @retry="retry"
                    @discard="chat.discard"
                    @reply="startReply"
                    @jump="jumpTo"
                    @menu="openMenu"
                    @open-attachment="openAttachment"
                    @react="react"
                  />
                </div>
              </div>
            </section>

            <!-- Someone is typing: a bubble of bouncing dots where their message will appear -->
            <Transition
              enter-active-class="transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none"
              leave-active-class="transition-opacity duration-150 motion-reduce:transition-none"
              enter-from-class="opacity-0 translate-y-2"
              leave-to-class="opacity-0"
            >
              <div v-if="typingPeople.length && !hasNewer" class="mt-3 flex items-end gap-2" aria-hidden="true">
                <div class="w-8 shrink-0">
                  <ChatAvatar :person="typingAvatar" size="sm" />
                </div>
                <div class="flex flex-col items-start">
                  <span v-if="conversation.type !== 'direct'" class="mb-1 ml-3 text-[11px] font-semibold text-white/45 light:text-slate-500">{{ typingText }}</span>
                  <div class="flex h-9 items-center rounded-[20px] border border-white/8 bg-white/8 px-4 text-white/55 light:border-slate-200/90 light:bg-white light:text-slate-400 light:shadow-[0_1px_2px_rgba(11,31,23,0.06)]">
                    <TypingDots />
                  </div>
                </div>
              </div>
            </Transition>

            <p v-if="loadingNewer" class="flex items-center justify-center gap-2 py-2 text-[11px] text-white/45 light:text-slate-500">
              <Loader2 :size="13" class="animate-spin" /> {{ t('Loading newer messages…') }}
            </p>
            <!-- Loads the next page when reading old history and approaching its end -->
            <div ref="bottomSentinel" class="h-px" aria-hidden="true" />
          </template>
        </div>

        <Transition
          enter-active-class="transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none"
          leave-active-class="transition-[opacity,transform] duration-150 ease-in motion-reduce:transition-none"
          enter-from-class="opacity-0 translate-y-2"
          leave-to-class="opacity-0 translate-y-2"
        >
          <button
            v-if="messagesLoaded && showJump"
            type="button"
            class="absolute right-4 bottom-3 flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-zinc-900/95 px-3 py-2 text-xs font-semibold text-slate-100 shadow-lg backdrop-blur transition-colors hover:bg-zinc-800 light:border-slate-200 light:bg-white/95 light:text-slate-800 light:hover:bg-slate-50"
            :aria-label="newWhileAway ? t('{count} new messages, jump to latest', { count: newWhileAway }) : t('Jump to latest')"
            @click="jumpToLatest"
          >
            <span v-if="newWhileAway" class="rounded-full bg-brand-500 px-1.75 py-0.5 text-[10px] text-white">{{ newWhileAway > 99 ? '99+' : newWhileAway }}</span>
            <ArrowDown :size="14" />
          </button>
        </Transition>

        <ChatSearchPanel :is-open="searchOpen" :conversation="conversation" @close="searchOpen = false" @jump="jumpFromSearch" />
      </div>

      <p class="sr-only" aria-live="polite">{{ typingText }}</p>
      <MessageComposer
        ref="composer"
        :conversation-id="conversationId"
        :mention-context="mentionContext"
        :disabled-reason="conversation.canSend ? null : conversation.readOnlyReason"
        :reply-to="replyingTo"
        :editing="editing"
        @send="send"
        @typing="chat.notifyTyping(conversationId)"
        @cancel-reply="replyingTo = null"
        @save-edit="saveEdit"
        @cancel-edit="editing = null"
        @edit-last="editLast"
      />
    </template>

    <div v-else class="flex flex-1 items-center justify-center">
      <Loader2 :size="22" class="animate-spin text-white/40" />
    </div>

    <GroupDetailsPanel
      v-if="conversation?.type === 'group'"
      :is-open="detailsOpen"
      :conversation="conversation"
      @close="detailsOpen = false"
      @changed="reloadConversation"
      @left="onLeft"
    />

    <MessageActionsMenu
      :anchor="menu?.anchor ?? null"
      :items="menuItems"
      :show-reactions="Boolean(menu && canReactTo(menu.message))"
      :chosen-reaction="menu?.message.reactions.find(reaction => reaction.mine)?.emoji ?? null"
      @react="reactFromMenu"
      @close="menu = null"
    />
    <MessageActionsMenu :anchor="headerMenu" :items="headerMenuItems" :label="t('Conversation actions')" @close="headerMenu = null" />

    <ChatImageViewer :items="viewer?.items ?? NO_IMAGES" :start-index="viewer?.index ?? 0" @close="viewer = null" />
    <PostToLessonDialog :message="postingToLesson" :course="conversation?.course ?? null" @close="postingToLesson = null" />
    <ForwardDialog :message="forwarding" @close="forwarding = null" />

    <PromptModal
      :is-open="reporting !== null"
      :title="t('Report this {type}', { type: t('message') })"
      :description="t('An admin will review it. Reports are anonymous to the author.')"
      :label="t('What is wrong with it?')"
      :placeholder="t('Spam, abuse, off-topic...')"
      :confirm-label="t('Send report')"
      tone="danger"
      required
      :maxlength="500"
      :loading="busy"
      @close="reporting = null"
      @confirm="sendReport"
    />

    <ChatDialog
      :is-open="deleting !== null"
      :title="t('Delete message?')"
      :description="canUnsend ? t('Unsend removes it for everyone in this conversation. Delete for me only removes it from your view.') : t('It disappears from your view only; everyone else still sees it.')"
      @close="deleting = null"
    >
      <div class="flex flex-col gap-2">
        <button
          v-if="canUnsend"
          type="button"
          class="flex cursor-pointer items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/8 px-3.5 py-3 text-left transition-colors hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-50 light:border-rose-200 light:bg-rose-50"
          :disabled="busy"
          @click="unsend"
        >
          <Undo2 :size="17" class="mt-0.5 shrink-0 text-rose-400 light:text-rose-600" />
          <span>
            <span class="block text-[13px] font-semibold text-rose-300 light:text-rose-700">{{ t('Unsend for everyone') }}</span>
            <span class="block text-xs text-white/50 light:text-slate-500">{{ t('Everyone sees "Message deleted" instead.') }}</span>
          </span>
        </button>
        <button
          type="button"
          class="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/4 px-3.5 py-3 text-left transition-colors hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-50 light:border-slate-200 light:bg-white light:hover:bg-slate-50"
          :disabled="busy"
          @click="removeForMe"
        >
          <EyeOff :size="17" class="mt-0.5 shrink-0 text-white/60 light:text-slate-500" />
          <span>
            <span class="block text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ t('Delete for me') }}</span>
            <span class="block text-xs text-white/50 light:text-slate-500">{{ t('Others in the conversation still see it.') }}</span>
          </span>
        </button>
        <p v-if="deleting?.mine && !canUnsend && !deleting.deleted" class="text-[11px] text-white/40 light:text-slate-400">
          {{ t('Messages can only be unsent for everyone within 15 minutes of sending.') }}
        </p>
      </div>
    </ChatDialog>

    <PromptModal
      :is-open="blockOpen"
      :title="t('Block {name}?', { name: title })"
      :description="t(`They won't be able to message you directly or invite you to groups. They aren't told.`)"
      :confirm-label="t('Block')"
      tone="danger"
      :show-input="false"
      :loading="busy"
      @close="blockOpen = false"
      @confirm="blockPeer"
    />
  </div>
</template>

<script setup lang="ts">
import { useIntervalFn, useNow } from '@vueuse/core'
import { Archive, ArrowDown, ArrowLeft, Ban, Bell, BellOff, CircleCheck, CircleX, Copy, Forward as ForwardIcon, GraduationCap, Eye, EyeOff, Flag, List as ListIcon, Loader2, MessageCircleOff, MoreVertical, Pencil, Pin, PinOff, Search, Reply as ReplyIcon, Trash2, Undo2, Upload, Users } from 'lucide-vue-next'
import ChatDialog from '~/components/chat/ChatDialog.vue'
import ChatImageViewer from '~/components/chat/ChatImageViewer.vue'
import ChatSearchPanel from '~/components/chat/ChatSearchPanel.vue'
import PostToLessonDialog from '~/components/chat/PostToLessonDialog.vue'
import ForwardDialog from '~/components/chat/ForwardDialog.vue'
import MessageActionsMenu from '~/components/chat/MessageActionsMenu.vue'
import TypingDots from '~/components/chat/TypingDots.vue'
import { useModeration } from '~/composables/useModeration'
import type { ChatAttachment, ChatConversation, ChatMenuAnchor, ChatMessageAction, ChatOutgoingFile, ChatPerson, ChatRunPosition, PendingChatMessage } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import GroupDetailsPanel from '~/components/chat/GroupDetailsPanel.vue'
import MessageBubble from '~/components/chat/MessageBubble.vue'
import MessageComposer from '~/components/chat/MessageComposer.vue'
import PromptModal from '~/components/shared/PromptModal.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useAuthStore } from '~/composables/useAuth'
import { useChat } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { formatDate } from '~/utils/dateTime'
import { neutralAction } from '~/utils/ui'

/** One conversation: history, live updates, read receipts and the message box. */
const props = withDefaults(defineProps<{
  conversationId: number
  backTo?: string
}>(), {
  backTo: '/chat',
})

const { t } = useT()
const toast = useAppToast()
const auth = useAuthStore()
const chat = useChat()
const api = useChatApi()

const local = ref<ChatConversation | null>(null)
const loadFailed = ref(false)
const messagesLoaded = ref(false)
const loadingOlder = ref(false)
const detailsOpen = ref(false)
const blockOpen = ref(false)
const blocked = ref(false)
const busy = ref(false)
const scroller = ref<HTMLElement | null>(null)
const pinnedToBottom = ref(true)

const iconButton = 'cursor-pointer rounded-lg p-2 text-white/60 transition-colors hover:bg-white/8 hover:text-white light:text-slate-500 light:hover:bg-slate-100 light:hover:text-slate-900'

// Live updates land in the shared list; conversations I only read (support, as an admin) stay local
const conversation = computed(() => chat.findConversation(props.conversationId) ?? local.value)
const items = computed<PendingChatMessage[]>(() => chat.messages.value[props.conversationId] ?? [])

const title = computed(() => conversation.value?.type === 'support' && !auth.isAdmin ? t('Support') : conversation.value?.title ?? '')
const subtitle = computed(() => {
  const value = conversation.value
  if (!value) return ''
  if (value.type === 'course') return t('Course chat · {course}', { course: value.course?.title ?? '' })
  if (value.type === 'group') {
    const members = t('{count} members', { count: value.group?.memberCount ?? 0 })
    return value.status === 'archived' ? `${t('Archived')} · ${members}` : `${value.course?.title ?? ''} · ${members}`
  }
  if (value.type === 'support') return value.status === 'closed' ? t('Closed') : t('Our team usually replies within a day')
  return value.peer?.staff ? t('Instructor') : t('Classmate')
})

// ---- Presence: "Active now", or how long ago (refreshed every minute) ----

// VueUse 15 dropped `interval` and ticks every animation frame by default; a minute is plenty here
const now = useNow({ scheduler: update => useIntervalFn(update, 60_000) })
const peerOnline = computed(() => conversation.value?.type === 'direct' && Boolean(conversation.value.peerPresence?.online))

const presenceText = computed(() => {
  const presence = conversation.value?.type === 'direct' ? conversation.value.peerPresence : null
  if (!presence) return ''
  if (presence.online) return t('Active now')
  if (!presence.lastSeenAt) return ''
  const minutes = Math.floor((now.value.getTime() - new Date(presence.lastSeenAt).getTime()) / 60_000)
  if (minutes < 1) return t('Active just now')
  if (minutes < 60) return t('Active {count}m ago', { count: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('Active {count}h ago', { count: hours })
  const days = Math.floor(hours / 24)
  return days < 7 ? t('Active {count}d ago', { count: days }) : ''
})

const canModerate = computed(() => {
  const value = conversation.value
  if (!value) return false
  if (value.type === 'group') return value.myRole === 'owner' || value.myRole === 'admin'
  return value.type === 'course' && auth.isStaff
})

const myNewestId = computed(() => {
  const mine = items.value.filter(item => item.mine && item.id > 0 && item.kind === 'text')
  return mine.length ? mine[mine.length - 1]!.id : null
})

const receipt = computed<'Sent' | 'Delivered' | 'Seen' | null>(() => {
  const value = conversation.value
  if (value?.type !== 'direct' || !myNewestId.value) return null
  const peer = value.peerReceipt
  if (peer && peer.readMessageId >= myNewestId.value) return 'Seen'
  if (peer && peer.deliveredMessageId >= myNewestId.value) return 'Delivered'
  return 'Sent'
})

const typingPeople = computed(() => (chat.typing.value[props.conversationId] ?? []).filter(person => person.id !== auth.user?.userId))

const typingText = computed(() => {
  const people = typingPeople.value
  if (!people.length) return ''
  return people.length === 1 ? t('{name} is typing…', { name: people[0]!.name }) : t('Several people are typing…')
})

/** The picture for the typing bubble: the peer, or the typist's avatar from their messages on screen. */
const typingAvatar = computed<ChatPerson | null>(() => {
  const first = typingPeople.value[0]
  if (!first) return null
  if (first.id && conversation.value?.peer?.id === first.id) return conversation.value.peer
  for (let index = items.value.length - 1; index >= 0; index--) {
    const sender = items.value[index]!.sender
    if (first.id && sender?.id === first.id) return sender
  }
  return { id: first.id, name: first.name, avatarUrl: null, staff: false }
})

// Messages from one person less than RUN_GAP_MS apart join into one run of bubbles;
// a pause of TIME_BREAK_MS or more within a day shows the time between them.
const RUN_GAP_MS = 5 * 60_000
const TIME_BREAK_MS = 15 * 60_000
const SKELETON = ['w-2/3', 'w-1/2', 'w-2/5', 'w-3/5', 'w-1/3', 'w-1/2']
const NO_IMAGES: ChatAttachment[] = []

type MessageRow = { kind: 'message', key: string, message: PendingChatMessage, position: ChatRunPosition }
type Row =
  | { kind: 'unread', key: string }
  | { kind: 'time', key: string, label: string }
  | MessageRow

interface DayGroup {
  key: string
  label: string
  rows: Row[]
}

// The last message read before opening; messages after it sit below a "New messages" divider
const unreadAfterId = ref<number | null>(null)

function keyOf(message: PendingChatMessage) {
  // Own messages keep their clientMessageId key, so a pending bubble turns into the saved one without redrawing
  return message.clientMessageId ?? `m${message.id}`
}

function timeLabel(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

/** Days, the unread divider, time breaks and runs of bubbles, worked out once per change instead of per render. */
const days = computed<DayGroup[]>(() => {
  const out: DayGroup[] = []
  const seenDays = new Map<string, number>()
  const today = new Date().toDateString()
  const yesterday = new Date(Date.now() - 86_400_000).toDateString()
  let group: DayGroup | null = null
  let groupDay = ''
  let previous: PendingChatMessage | null = null
  let previousRow: MessageRow | null = null
  let dividerPlaced = false
  for (const message of items.value) {
    const at = new Date(message.createdAt)
    const day = at.toDateString()
    if (!group || day !== groupDay) {
      // A day seen again (clock skew) gets its own section with a distinct key
      const repeat = seenDays.get(day) ?? 0
      seenDays.set(day, repeat + 1)
      const label = day === today ? t('Today') : day === yesterday ? t('Yesterday') : formatDate(message.createdAt)
      group = { key: repeat ? `day-${day}-${repeat}` : `day-${day}`, label, rows: [] }
      groupDay = day
      out.push(group)
      previous = null
      previousRow = null
    }
    let breaksRun = false
    if (!dividerPlaced && unreadAfterId.value !== null && message.id > unreadAfterId.value && !message.mine && message.kind === 'text') {
      group.rows.push({ kind: 'unread', key: 'unread' })
      dividerPlaced = true
      breaksRun = true
    }
    const gap = previous ? at.getTime() - new Date(previous.createdAt).getTime() : 0
    if (previous && gap >= TIME_BREAK_MS) {
      group.rows.push({ kind: 'time', key: `time-${keyOf(message)}`, label: timeLabel(message.createdAt) })
      breaksRun = true
    }
    const sameSender = previous !== null && previous.mine === message.mine
      && (message.mine || (Boolean(message.sender?.id) && previous.sender?.id === message.sender?.id))
    const joins = !breaksRun && sameSender && previous?.kind === 'text' && message.kind === 'text' && gap < RUN_GAP_MS
    const row: MessageRow = { kind: 'message', key: keyOf(message), message, position: joins ? 'last' : 'single' }
    if (joins && previousRow) previousRow.position = previousRow.position === 'single' ? 'first' : 'middle'
    group.rows.push(row)
    previous = message
    previousRow = row
  }
  return out
})

// ---- New arrivals animate in; history that loads (opening, paging, jumping) doesn't ----

const knownKeys = new Set<string>()
const freshKeys = ref(new Set<string>())
let quiet = 0

watch(items, (list) => {
  for (const message of list) {
    const key = keyOf(message)
    if (knownKeys.has(key)) continue
    knownKeys.add(key)
    if (!quiet && messagesLoaded.value) freshKeys.value.add(key)
  }
})

/** Runs a load whose messages are history, not new arrivals. */
async function quietly<T>(work: () => Promise<T>): Promise<T> {
  quiet += 1
  try {
    return await work()
  } finally {
    await nextTick()
    quiet -= 1
  }
}

function me(): ChatPerson | null {
  if (!auth.user) return null
  return { id: auth.user.userId, name: auth.userName, avatarUrl: auth.user.avatar ?? null, staff: auth.isStaff }
}

async function load() {
  loadFailed.value = false
  messagesLoaded.value = false
  local.value = null
  disconnectObserver()
  const found = await chat.refreshConversation(props.conversationId)
  if (!found) {
    loadFailed.value = true
    return
  }
  local.value = found
  try {
    unreadAfterId.value = await quietly(() => chat.openThread(props.conversationId))
    messagesLoaded.value = true
    newWhileAway.value = 0
    await nextTick()
    positionOnOpen()
    observeEdges()
    openLinkedMessage()
  } catch {
    loadFailed.value = true
  }
  if (found.type === 'direct' && found.peer?.id) {
    api.blocks().then((list) => { blocked.value = list.some(item => item.user.id === found.peer?.id) }).catch(() => {})
  }
}

async function reloadConversation() {
  const found = await chat.refreshConversation(props.conversationId)
  if (found) local.value = found
  else loadFailed.value = true
}

const loadingNewer = ref(false)
// Messages that arrived while the reader was scrolled up or reading older history
const newWhileAway = ref(0)
const topSentinel = ref<HTMLElement | null>(null)
const bottomSentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

const hasNewer = computed(() => Boolean(chat.hasNewer.value[props.conversationId]))
const showJump = computed(() => !pinnedToBottom.value || hasNewer.value)

/** Opens at the "New messages" divider when there is one, otherwise at the newest message. */
function positionOnOpen() {
  const element = scroller.value
  if (!element) return
  const divider = element.querySelector<HTMLElement>('[data-unread]')
  if (divider) {
    element.scrollTop += divider.getBoundingClientRect().top - element.getBoundingClientRect().top - 48
    updatePinned()
  } else {
    pinnedToBottom.value = true
    scrollToBottom()
  }
}

function updatePinned() {
  const element = scroller.value
  if (!element) return
  pinnedToBottom.value = !hasNewer.value && element.scrollHeight - element.scrollTop - element.clientHeight < 80
  if (pinnedToBottom.value) newWhileAway.value = 0
}

function onScroll() {
  updatePinned()
}

// Images change height when they load; keep the newest message in view if the reader is at the bottom
function onMediaLoad() {
  if (pinnedToBottom.value) scrollToBottom()
}

function scrollToBottom(smooth = false) {
  nextTick(() => {
    const element = scroller.value
    if (element) element.scrollTo({ top: element.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  })
}

/** Loads the next page a screen before the reader reaches either end, in both directions. */
function observeEdges() {
  disconnectObserver()
  if (!scroller.value || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      if (entry.target === topSentinel.value) loadOlder()
      if (entry.target === bottomSentinel.value) loadNewer()
    }
  }, { root: scroller.value, rootMargin: '600px 0px' })
  if (topSentinel.value) observer.observe(topSentinel.value)
  if (bottomSentinel.value) observer.observe(bottomSentinel.value)
}

function disconnectObserver() {
  observer?.disconnect()
  observer = null
}

/** The first message at least partly on screen: the reader's place. */
function firstVisibleMessage(element: HTMLElement) {
  const top = element.getBoundingClientRect().top
  for (const node of element.querySelectorAll<HTMLElement>('[data-message-id]')) {
    if (node.getBoundingClientRect().bottom > top) return node
  }
  return null
}

/** Runs a change that adds or drops messages above or below, keeping what the reader sees exactly in place. */
async function keepPlace(work: () => Promise<void>) {
  const element = scroller.value
  const anchor = element ? firstVisibleMessage(element) : null
  const before = anchor?.getBoundingClientRect().top ?? 0
  await work()
  await nextTick()
  if (element && anchor?.isConnected) element.scrollTop += anchor.getBoundingClientRect().top - before
  // A sentinel still in range after a short page fires again once re-observed
  observeEdges()
}

async function loadOlder() {
  if (loadingOlder.value || !chat.hasOlder.value[props.conversationId]) return
  loadingOlder.value = true
  try {
    await quietly(() => keepPlace(() => chat.loadOlder(props.conversationId)))
  } catch (err) {
    toast.error(t('Unable to load messages'), getErrorMessage(err, t('Try again in a moment')))
  } finally {
    loadingOlder.value = false
  }
}

async function loadNewer() {
  if (loadingNewer.value || !hasNewer.value) return
  loadingNewer.value = true
  try {
    await quietly(() => keepPlace(() => chat.loadNewer(props.conversationId)))
    updatePinned()
  } catch (err) {
    toast.error(t('Unable to load messages'), getErrorMessage(err, t('Try again in a moment')))
  } finally {
    loadingNewer.value = false
  }
}

/** Back to the newest message: a scroll when it's loaded, a fresh page when reading old history. */
async function jumpToLatest() {
  newWhileAway.value = 0
  if (hasNewer.value) {
    loadingNewer.value = true
    try {
      await quietly(() => chat.jumpToLatest(props.conversationId))
      await nextTick()
      observeEdges()
    } catch (err) {
      toast.error(t('Unable to load messages'), getErrorMessage(err, t('Try again in a moment')))
    } finally {
      loadingNewer.value = false
    }
    pinnedToBottom.value = true
    scrollToBottom()
    return
  }
  pinnedToBottom.value = true
  scrollToBottom(true)
}

// Group and course chats can @mention people; direct and support chats can't
const mentionContext = computed(() => {
  const value = conversation.value
  if (!value || (value.type !== 'group' && value.type !== 'course')) return null
  return { conversationId: value.id, type: value.type, courseSlug: value.course?.slug ?? null }
})

async function send(body: string, files: ChatOutgoingFile[], mentions: ChatPerson[] = []) {
  const replyTo = replyingTo.value
  replyingTo.value = null
  unreadAfterId.value = null
  newWhileAway.value = 0
  pinnedToBottom.value = true
  scrollToBottom()
  try {
    await chat.send(props.conversationId, body, files, me(), replyTo, mentions)
  } catch (err) {
    toast.error(t('Message not sent'), getErrorMessage(err, t('Unable to send the message')))
  }
}

async function retry(message: PendingChatMessage) {
  try {
    await chat.retry(message)
  } catch (err) {
    toast.error(t('Message not sent'), getErrorMessage(err, t('Unable to send the message')))
  }
}

// ---- Message menu (the ⋯ toggle, right-click or long-press) ----

// 'full': everything (⋯, right-click, long-press); 'react': just the reactions (the hover smiley)
const menu = ref<{ message: PendingChatMessage, anchor: ChatMenuAnchor, mode: 'full' | 'react' } | null>(null)
const reporting = ref<PendingChatMessage | null>(null)
const { reportContent } = useModeration()

function openMenu(message: PendingChatMessage, anchor: ChatMenuAnchor | null, mode: 'full' | 'react' = 'full') {
  headerMenu.value = null
  menu.value = anchor ? { message, anchor, mode } : null
}

// ---- Reactions ----

function canReactTo(message: PendingChatMessage) {
  return Boolean(conversation.value?.canSend) && message.kind === 'text' && message.id > 0 && !message.deleted && !message.hidden
}

/** Adds the reaction, or takes it back when it's already mine. */
async function react(message: PendingChatMessage, emoji: string) {
  const current = items.value.find(item => item.id === message.id) ?? message
  try {
    await chat.toggleReaction(current, emoji, me())
  } catch (err) {
    toast.error(t('Reaction not saved'), getErrorMessage(err, t('Try again in a moment')))
  }
}

function reactFromMenu(emoji: string) {
  const message = menu.value?.message
  if (message) react(message, emoji)
}

// ---- Conversation menu (the header's ⋯): block and hide ----

const headerMenu = ref<ChatMenuAnchor | null>(null)

const headerMenuItems = computed<ChatMessageAction[]>(() => {
  const value = conversation.value
  if (!value) return []
  const items: ChatMessageAction[] = []
  if (value.type === 'direct' && value.peer?.id) {
    items.push(blocked.value
      ? { key: 'unblock', label: t('Unblock {name}', { name: title.value }), icon: Ban, run: unblockPeer }
      : { key: 'block', label: t('Block {name}', { name: title.value }), icon: Ban, danger: true, run: () => { blockOpen.value = true } })
  }
  if (value.myRole && !value.hidden) {
    items.push(value.pinned
      ? { key: 'unpin-chat', label: t('Unpin from top'), icon: PinOff, run: () => setConversationPinned(false) }
      : { key: 'pin-chat', label: t('Pin to top'), icon: Pin, run: () => setConversationPinned(true) })
  }
  if (value.myRole) {
    items.push(value.hidden
      ? { key: 'unhide', label: t('Show in my list'), icon: Eye, run: () => restoreConversation(props.conversationId) }
      : { key: 'hide', label: t('Hide from my list'), icon: Archive, run: hideConversation })
  }
  return items
})

function toggleHeaderMenu(event: MouseEvent) {
  if (headerMenu.value) {
    headerMenu.value = null
    return
  }
  menu.value = null
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  headerMenu.value = { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, alignEnd: true }
}

// ---- Image viewer ----

const viewer = ref<{ items: ChatAttachment[], index: number } | null>(null)

/** Opens the viewer on one of a message's pictures or PDFs, with the others a swipe away. */
function openAttachment(message: PendingChatMessage, attachmentId: number) {
  const items = message.attachments.filter(file => file.url
    && (file.contentType.startsWith('image/') || file.contentType === 'application/pdf'))
  const index = items.findIndex(file => file.id === attachmentId)
  if (index >= 0) viewer.value = { items, index }
}

/** What the viewer may do with the message the menu is open on. */
const menuItems = computed<ChatMessageAction[]>(() => {
  const message = menu.value?.message
  if (!message || menu.value?.mode === 'react') return []
  const live = !message.deleted && !message.hidden && message.id > 0
  const items: ChatMessageAction[] = []
  if (live && conversation.value?.canSend) items.push({ key: 'reply', label: t('Reply'), icon: ReplyIcon, run: () => startReply(message) })
  if (canEdit(message)) items.push({ key: 'edit', label: t('Edit'), icon: Pencil, run: () => startEdit(message) })
  if (live && message.kind === 'text' && conversation.value?.canPin) {
    items.push(pinnedIds.value.has(message.id)
      ? { key: 'unpin', label: t('Unpin'), icon: PinOff, run: () => setPinned(message.id, false) }
      : { key: 'pin', label: t('Pin'), icon: Pin, run: () => setPinned(message.id, true) })
  }
  if (live && message.kind === 'text') items.push({ key: 'forward', label: t('Forward'), icon: ForwardIcon, run: () => { forwarding.value = message } })
  if (canMarkAnswer(message)) {
    items.push(message.answer
      ? { key: 'unmark-answer', label: t('Unmark answer'), icon: CircleX, run: () => setAnswer(message, false) }
      : { key: 'mark-answer', label: t('Mark as answer'), icon: CircleCheck, run: () => setAnswer(message, true) })
  }
  if (live && message.mine && message.body && conversation.value?.course
    && (conversation.value.type === 'course' || conversation.value.type === 'group')) {
    items.push({ key: 'lesson-qa', label: t('Post to lesson Q&A'), icon: GraduationCap, run: () => { postingToLesson.value = message } })
  }
  if (live && message.body) items.push({ key: 'copy', label: t('Copy text'), icon: Copy, run: () => copyText(message) })
  if (live && canModerate.value && !message.mine) items.push({ key: 'hide', label: t('Hide message'), icon: EyeOff, run: () => hideMessage(message) })
  if (live && !message.mine) items.push({ key: 'report', label: t('Report'), icon: Flag, run: () => { reporting.value = message } })
  if (message.id > 0) items.push({ key: 'delete', label: t('Delete'), icon: Trash2, danger: true, run: () => { deleting.value = message } })
  return items
})

async function copyText(message: PendingChatMessage) {
  try {
    await navigator.clipboard.writeText(message.body ?? '')
    toast.success(t('Copied'))
  } catch {
    toast.error(t('Unable to copy'), t('Select the text and copy it instead.'))
  }
}

async function sendReport(reason: string) {
  const message = reporting.value
  if (!message) return
  busy.value = true
  try {
    await reportContent('chat_message', message.id, reason)
    toast.success(t('Report sent'), t('Thanks, an admin will take a look.'))
    reporting.value = null
  } catch (err) {
    toast.error(t('Report not sent'), getErrorMessage(err, t('Unable to send the report')))
  } finally {
    busy.value = false
  }
}

// ---- Replies ----

const composer = ref<InstanceType<typeof MessageComposer> | null>(null)
const replyingTo = ref<PendingChatMessage | null>(null)
const highlightId = ref<number | null>(null)
let highlightTimer: ReturnType<typeof setTimeout> | null = null

function startReply(message: PendingChatMessage) {
  editing.value = null
  replyingTo.value = message
  nextTick(() => composer.value?.focus())
}

// ---- Searching, and links to one message (/chat/{id}?message={messageId}, from search results) ----

const route = useRoute()
const router = useRouter()
const searchOpen = ref(false)

function jumpFromSearch(messageId: number) {
  jumpTo(messageId)
  // On a phone the panel covers the thread
  if (import.meta.client && window.innerWidth < 640) searchOpen.value = false
}

/** Jumps to the message a link names, once; the query is dropped so a reload doesn't jump again. */
function openLinkedMessage() {
  const messageId = Number(route.query.message)
  if (!Number.isInteger(messageId) || messageId <= 0) return
  const { message: _message, ...rest } = route.query
  router.replace({ query: rest })
  jumpTo(messageId)
}

// Already in this conversation: a new search result only changes the query
watch(() => route.query.message, (value) => {
  if (value && messagesLoaded.value) openLinkedMessage()
})

// ---- Answers (group and course chats) and posting to lesson Q&A ----

const postingToLesson = ref<PendingChatMessage | null>(null)
const forwarding = ref<PendingChatMessage | null>(null)

/** The person who asked, or the chat's staff/admins, may mark a reply as the answer to what it quotes. */
function canMarkAnswer(message: PendingChatMessage) {
  const value = conversation.value
  if (!value || (value.type !== 'group' && value.type !== 'course') || !value.canSend) return false
  if (message.kind !== 'text' || message.id <= 0 || message.deleted || message.hidden) return false
  if (!message.replyTo || message.replyTo.unavailable) return false
  return message.replyTo.sender?.id === auth.user?.userId || canModerate.value
}

async function setAnswer(message: PendingChatMessage, marked: boolean) {
  try {
    const saved = marked ? await api.markAnswer(message.id) : await api.unmarkAnswer(message.id)
    chat.upsertMessage(saved)
    // The question and a replaced answer change too; live updates follow, this shows it at once
    const question = items.value.find(item => item.id === message.replyTo?.id)
    if (question) {
      const previous = question.answerId ? items.value.find(item => item.id === question.answerId) : null
      if (previous && previous.id !== saved.id) chat.upsertMessage({ ...previous, answer: false })
      chat.upsertMessage({ ...question, answerId: marked ? saved.id : null })
    }
    toast.success(marked ? t('Marked as the answer') : t('Answer unmarked'))
  } catch (err) {
    toast.error(t('Not saved'), getErrorMessage(err, t('Unable to update the answer')))
  }
}

// ---- Pinned messages ----

const pins = computed(() => conversation.value?.pins ?? [])
const pinnedIds = computed(() => new Set(pins.value.map(pin => pin.messageId)))
const pinIndex = ref(0)
const pinsOpen = ref(false)
const currentPin = computed(() => pins.value[pinIndex.value] ?? pins.value[0] ?? null)

watch(() => pins.value.length, (count) => {
  if (pinIndex.value >= count) pinIndex.value = 0
  if (!count) pinsOpen.value = false
})

/** Jumps to the pin shown, then shows the next one, round and round. */
function openPin() {
  const pin = currentPin.value
  if (!pin) return
  jumpTo(pin.messageId)
  pinIndex.value = (pinIndex.value + 1) % pins.value.length
}

async function setPinned(messageId: number, pinned: boolean) {
  try {
    const updated = pinned ? await api.pinMessage(messageId) : await api.unpinMessage(messageId)
    if (updated.myRole !== null || chat.findConversation(updated.id)) chat.upsertConversation(updated)
    if (local.value?.id === updated.id) local.value = updated
    if (pinned) pinIndex.value = 0
    toast.success(pinned ? t('Message pinned') : t('Message unpinned'))
  } catch (err) {
    toast.error(pinned ? t('Not pinned') : t('Not unpinned'), getErrorMessage(err, t('Unable to update pinned messages')))
  }
}

/** Keeps this conversation at the top of my list, or stops. */
async function setConversationPinned(pinned: boolean) {
  try {
    const updated = await api.updateConversation(props.conversationId, { pinned })
    chat.upsertConversation(updated)
    if (local.value?.id === updated.id) local.value = updated
    toast.success(pinned ? t('Pinned to the top of your list') : t('Unpinned from the top of your list'))
  } catch (err) {
    toast.error(t('Not saved'), getErrorMessage(err, t('Unable to update the conversation')))
  }
}

function unpinFromList(messageId: number) {
  setPinned(messageId, false)
}

// ---- Editing my messages (within the edit window, like unsending) ----

const EDIT_WINDOW_MS = 15 * 60 * 1000
const editing = ref<PendingChatMessage | null>(null)

function canEdit(message: PendingChatMessage) {
  return message.mine && message.kind === 'text' && message.id > 0 && !message.deleted && !message.hidden
    && Boolean(conversation.value?.canSend) && Date.now() - new Date(message.createdAt).getTime() < EDIT_WINDOW_MS
}

function startEdit(message: PendingChatMessage) {
  replyingTo.value = null
  editing.value = message
  nextTick(() => composer.value?.focus())
}

/** ↑ in an empty message box: my newest message I can still edit. */
function editLast() {
  const last = [...items.value].reverse().find(canEdit)
  if (last) startEdit(last)
}

async function saveEdit(body: string, mentions: ChatPerson[] = []) {
  const message = editing.value
  editing.value = null
  if (!message) return
  const current = items.value.find(item => item.id === message.id) ?? message
  if ((current.body ?? '').trim() === body.trim()) return
  try {
    await chat.editMessage(current, body, mentions)
  } catch (err) {
    toast.error(t('Message not edited'), getErrorMessage(err, t('Unable to edit the message')))
  }
}

/** Scrolls to a quoted message (loading it first if it's outside the window) and flashes it. */
async function jumpTo(messageId: number) {
  try {
    const found = await quietly(() => chat.showMessage(props.conversationId, messageId))
    if (!found) {
      toast.info(t('Message not available'), t('It was deleted, or you removed it from your view.'))
      return
    }
    await nextTick()
    scroller.value?.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`)?.scrollIntoView({ block: 'center' })
    updatePinned()
    observeEdges()
    highlightId.value = messageId
    if (highlightTimer) clearTimeout(highlightTimer)
    highlightTimer = setTimeout(() => { highlightId.value = null }, 1600)
  } catch (err) {
    toast.error(t('Unable to load messages'), getErrorMessage(err, t('Try again in a moment')))
  }
}

// ---- Deleting ----

const UNSEND_WINDOW_MS = 15 * 60 * 1000
const deleting = ref<PendingChatMessage | null>(null)
const canUnsend = computed(() => {
  const message = deleting.value
  return Boolean(message && message.mine && !message.deleted && !message.hidden
    && Date.now() - new Date(message.createdAt).getTime() < UNSEND_WINDOW_MS)
})

/** Removes the message for everyone (the sender only, within the unsend window). */
async function unsend() {
  const message = deleting.value
  if (!message) return
  busy.value = true
  try {
    chat.upsertMessage(await api.deleteMessage(message.id))
    if (replyingTo.value?.id === message.id) replyingTo.value = null
    if (editing.value?.id === message.id) editing.value = null
    deleting.value = null
  } catch (err) {
    toast.error(t('Not deleted'), getErrorMessage(err, t('Unable to delete the message')))
  } finally {
    busy.value = false
  }
}

/** Removes the message from my view only. */
async function removeForMe() {
  const message = deleting.value
  if (!message) return
  busy.value = true
  try {
    await chat.deleteForMe(message)
    if (replyingTo.value?.id === message.id) replyingTo.value = null
    if (editing.value?.id === message.id) editing.value = null
    deleting.value = null
  } catch (err) {
    toast.error(t('Not deleted'), getErrorMessage(err, t('Unable to delete the message')))
  } finally {
    busy.value = false
  }
}

// ---- Drag and drop ----

const dragging = ref(false)
let dragDepth = 0

function hasFiles(event: DragEvent) {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

function onDragEnter(event: DragEvent) {
  if (!hasFiles(event)) return
  dragDepth += 1
  dragging.value = true
}

function onDragOver(event: DragEvent) {
  if (hasFiles(event) && event.dataTransfer) {
    event.dataTransfer.dropEffect = conversation.value?.canSend ? 'copy' : 'none'
  }
}

function onDragLeave(event: DragEvent) {
  if (!hasFiles(event)) return
  dragDepth = Math.max(0, dragDepth - 1)
  if (!dragDepth) dragging.value = false
}

function onDrop(event: DragEvent) {
  dragDepth = 0
  dragging.value = false
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (!files.length) return
  if (!conversation.value?.canSend) {
    toast.warning(t(`Can't send here`), conversation.value?.readOnlyReason ? t(conversation.value.readOnlyReason) : undefined)
    return
  }
  composer.value?.addFiles(files)
  composer.value?.focus()
}

async function hideMessage(message: PendingChatMessage) {
  try {
    chat.upsertMessage(await api.hideMessage(message.id))
    toast.success(t('Message hidden'))
  } catch (err) {
    toast.error(t('Not hidden'), getErrorMessage(err, t('Unable to hide the message')))
  }
}

async function toggleMute() {
  const value = conversation.value
  if (!value) return
  try {
    const updated = await api.updateConversation(value.id, { muted: !value.muted })
    chat.upsertConversation(updated)
    chat.loadUnread()
  } catch (err) {
    toast.error(t('Not saved'), getErrorMessage(err, t('Unable to update the conversation')))
  }
}

async function hideConversation() {
  const id = props.conversationId
  try {
    await api.updateConversation(id, { hidden: true })
    chat.dropConversation(id)
    toast.info(t('Conversation hidden'), t('It comes back when a new message arrives, or find it under Hidden.'), {
      action: { label: t('Undo'), onClick: () => restoreConversation(id) },
    })
    await navigateTo(props.backTo)
  } catch (err) {
    toast.error(t('Not hidden'), getErrorMessage(err, t('Unable to update the conversation')))
  }
}

/** Puts a hidden conversation back in my list (Undo on the toast, or the menu of a hidden one I opened). */
async function restoreConversation(id: number) {
  try {
    const updated = await api.updateConversation(id, { hidden: false })
    chat.upsertConversation(updated)
    if (id === props.conversationId) local.value = updated
    toast.success(t('Back in your list'), updated.type === 'support' ? t('Support') : updated.title)
  } catch (err) {
    toast.error(t('Not saved'), getErrorMessage(err, t('Unable to update the conversation')))
  }
}

async function blockPeer() {
  const peerId = conversation.value?.peer?.id
  if (!peerId) return
  busy.value = true
  try {
    await api.block(peerId)
    blocked.value = true
    blockOpen.value = false
    await reloadConversation()
    toast.success(t('Blocked'), t(`They can't message you or invite you to groups.`))
  } catch (err) {
    toast.error(t('Not blocked'), getErrorMessage(err, t('Unable to block')))
  } finally {
    busy.value = false
  }
}

async function unblockPeer() {
  const peerId = conversation.value?.peer?.id
  if (!peerId) return
  try {
    await api.unblock(peerId)
    blocked.value = false
    await reloadConversation()
    toast.success(t('Unblocked'))
  } catch (err) {
    toast.error(t('Not unblocked'), getErrorMessage(err, t('Unable to unblock')))
  }
}

async function onLeft() {
  detailsOpen.value = false
  chat.dropConversation(props.conversationId)
  await navigateTo(props.backTo)
}

function onFocus() {
  chat.markRead(props.conversationId)
}

// New messages keep the view at the bottom unless the reader scrolled up or is reading older history
watch(() => items.value.length, () => {
  if (pinnedToBottom.value && !hasNewer.value) scrollToBottom()
  chat.markRead(props.conversationId)
})

// The typing bubble appears at the bottom; keep it in view for a reader who is there
watch(() => typingPeople.value.length > 0, (typing) => {
  if (typing && pinnedToBottom.value && !hasNewer.value) scrollToBottom(true)
})

// Count what arrives while the reader is away from the bottom, for the jump button
watch(() => conversation.value?.lastMessage?.id, (next, previous) => {
  if (!next || !previous || next <= previous) return
  const last = conversation.value?.lastMessage
  const mine = last?.sender?.id && last.sender.id === auth.user?.userId
  if (!mine && (!pinnedToBottom.value || hasNewer.value)) newWhileAway.value += 1
})

watch(() => props.conversationId, () => {
  searchOpen.value = false
  replyingTo.value = null
  editing.value = null
  load()
})

onMounted(() => {
  load()
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onFocus)
})

onBeforeUnmount(() => {
  disconnectObserver()
  if (highlightTimer) clearTimeout(highlightTimer)
  chat.closeThread(props.conversationId)
  window.removeEventListener('focus', onFocus)
  document.removeEventListener('visibilitychange', onFocus)
})
</script>
