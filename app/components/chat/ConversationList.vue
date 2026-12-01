<template>
  <div class="flex h-full min-h-0 flex-col">
    <div class="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
      <h1 class="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-50 light:text-slate-900">
        {{ t('Messages') }}
        <span
          v-if="chat.unreadTotal.value"
          :key="chat.unreadTotal.value"
          class="chat-reaction-pop rounded-full bg-brand-500 px-2 py-px text-[11px] font-bold text-white tabular-nums"
          :aria-label="t('{count} unread', { count: chat.unreadTotal.value })"
        >{{ chat.unreadTotal.value > 99 ? '99+' : chat.unreadTotal.value }}</span>
      </h1>
      <div class="flex items-center gap-1">
        <button type="button" :class="iconButton" :title="t('Chat settings')" :aria-label="t('Chat settings')" @click="$emit('settings')">
          <Settings :size="17" />
        </button>
        <button
          type="button"
          class="flex size-9 cursor-pointer items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-brand-700 text-white shadow-[0_6px_14px_-8px_rgba(14,124,90,0.9)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 active:scale-95"
          :title="t('New conversation')"
          :aria-label="t('New conversation')"
          @click="$emit('new')"
        >
          <SquarePen :size="16" />
        </button>
      </div>
    </div>

    <div class="px-4 pb-2.5">
      <label class="relative block">
        <Search :size="15" class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-white/35 light:text-slate-400" />
        <input v-model="search" type="search" :placeholder="t('Search conversations')" :aria-label="t('Search conversations')" :class="inputClass" class="rounded-full! pl-10!">
      </label>
    </div>

    <!-- Quick filters over the loaded list; more pages load as you scroll -->
    <div class="flex gap-1.5 overflow-x-auto px-4 pb-3" role="group" :aria-label="t('Show')">
      <button
        v-for="option in filterOptions"
        :key="option.value"
        type="button"
        class="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60"
        :class="filter === option.value
          ? 'border-brand-500/60 bg-brand-500 text-white'
          : 'border-white/10 bg-white/4 text-white/60 hover:bg-white/8 hover:text-white light:border-slate-200 light:bg-white light:text-slate-600 light:hover:bg-slate-100 light:hover:text-slate-900'"
        :aria-pressed="filter === option.value"
        @click="filter = option.value"
      >
        <component :is="option.icon" v-if="option.icon" :size="12" />
        {{ option.label }}
        <span
          v-if="option.count"
          class="rounded-full px-1.5 text-[10px] tabular-nums"
          :class="filter === option.value ? 'bg-white/25' : 'bg-brand-500 text-white'"
        >{{ option.count }}</span>
      </button>
    </div>

    <NuxtLink
      v-if="chat.invites.value.length"
      to="/chat/invites"
      class="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-[13px] font-semibold text-brand-300 no-underline hover:bg-brand-500/15 light:border-brand-200 light:bg-brand-50 light:text-brand-700"
    >
      <MailPlus :size="15" />
      <span class="flex-1">{{ t('Group invites') }}</span>
      <span class="rounded-full bg-brand-500 px-2 py-0.5 text-[11px] text-white">{{ chat.invites.value.length }}</span>
    </NuxtLink>

    <div ref="listScroller" class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
      <!-- Conversations I hid from my list, each with a way back -->
      <template v-if="filter === 'hidden'">
        <div v-if="hiddenLoading" class="flex flex-col gap-2 px-2">
          <div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
        </div>
        <div v-else-if="hiddenError" class="px-4 py-10 text-center text-[13px] text-white/45 light:text-slate-500">
          <p>{{ hiddenError }}</p>
          <button type="button" :class="neutralAction" class="mt-3" @click="loadHidden">{{ t('Try again') }}</button>
        </div>
        <div v-else-if="!hiddenShown.length" class="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span class="flex size-11 items-center justify-center rounded-2xl bg-white/5 text-white/40 light:bg-slate-100 light:text-slate-400">
            <EyeOff :size="20" />
          </span>
          <p class="text-[13px] font-semibold text-slate-200 light:text-slate-700">{{ search ? t('No conversations match.') : t('No hidden conversations') }}</p>
          <p class="text-xs text-white/45 light:text-slate-500">{{ t('Conversations you hide from your list show up here.') }}</p>
        </div>
        <template v-else>
          <p class="px-2.5 pt-1 pb-2 text-[11px] text-white/40 light:text-slate-400">{{ t('A hidden conversation comes back on its own when a new message arrives.') }}</p>
          <div
            v-for="item in hiddenShown"
            :key="item.id"
            class="flex items-center gap-2 rounded-xl py-1.5 pr-2 pl-2.5 transition-colors hover:bg-white/5 light:hover:bg-slate-100"
          >
            <NuxtLink :to="`/chat/${item.id}`" class="flex min-w-0 flex-1 items-center gap-3 py-1 no-underline">
              <ChatAvatar :person="item.peer" :type="item.type" class="opacity-70" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[13px] font-semibold text-slate-200 light:text-slate-800">{{ titleOf(item) }}</span>
                <span class="block truncate text-xs text-white/40 light:text-slate-500">
                  {{ item.lastMessage ? t(item.lastMessage.preview) : subtitleOf(item) }}
                </span>
              </span>
            </NuxtLink>
            <button
              type="button"
              class="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-brand-500/35 bg-brand-500/12 px-2.5 py-1 text-xs font-semibold text-brand-300 transition-colors hover:bg-brand-500/22 disabled:cursor-wait disabled:opacity-60 light:border-brand-200 light:bg-brand-50 light:text-brand-700 light:hover:bg-brand-100"
              :disabled="unhidingId === item.id"
              :aria-label="t('Unhide {name}', { name: titleOf(item) })"
              @click="unhide(item)"
            >
              <Loader2 v-if="unhidingId === item.id" :size="12" class="animate-spin" /><Eye v-else :size="12" />
              {{ t('Unhide') }}
            </button>
          </div>
        </template>
      </template>

      <template v-else>
      <div v-if="!chat.loaded.value && !chat.loadError.value" class="flex flex-col gap-2 px-2">
        <div v-for="n in 6" :key="n" class="h-14 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
      </div>
      <div v-else-if="chat.loadError.value && !chat.conversations.value.length" class="px-4 py-10 text-center text-[13px] text-white/45 light:text-slate-500">
        <p>{{ t(chat.loadError.value) }}</p>
        <button type="button" :class="neutralAction" class="mt-3" @click="chat.loadConversations()">{{ t('Try again') }}</button>
      </div>
      <div v-else-if="!filtered.length" class="flex flex-col items-center gap-2 px-6 py-12 text-center">
        <span class="flex size-11 items-center justify-center rounded-2xl bg-white/5 text-white/40 light:bg-slate-100 light:text-slate-400">
          <component :is="emptyState.icon" :size="20" />
        </span>
        <p class="text-[13px] font-semibold text-slate-200 light:text-slate-700">{{ emptyState.title }}</p>
        <p class="text-xs text-white/45 light:text-slate-500">{{ emptyState.hint }}</p>
        <button v-if="filter !== 'all' && !search" type="button" :class="neutralAction" class="mt-1" @click="filter = 'all'">{{ t('Show all') }}</button>
      </div>

      <template v-for="(item, index) in filtered" :key="item.id">
      <!-- Pinned conversations lead the list under their own heading -->
      <p v-if="index === 0 && item.pinned" :class="sectionLabel">
        <Pin :size="11" class="rotate-45" /> {{ t('Pinned') }}
      </p>
      <p v-else-if="!item.pinned && index > 0 && filtered[index - 1]?.pinned" :class="sectionLabel">{{ t('All messages') }}</p>
      <NuxtLink
        :to="`/chat/${item.id}`"
        class="relative flex items-center gap-3 rounded-xl px-2.5 py-2.5 no-underline transition-colors"
        :class="item.id === activeId
          ? 'bg-brand-500/12 before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-400 light:bg-brand-50 light:before:bg-brand-500'
          : 'hover:bg-white/5 light:hover:bg-slate-100'"
        :aria-current="item.id === activeId ? 'page' : undefined"
      >
        <ChatAvatar :person="item.peer" :type="item.type" :online="item.type === 'direct' && Boolean(item.peerPresence?.online)" />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5">
            <span class="truncate text-[13px] font-semibold text-slate-100 light:text-slate-900" :class="item.unread ? 'font-bold' : ''">{{ titleOf(item) }}</span>
            <BellOff v-if="item.muted" :size="12" class="shrink-0 text-white/35 light:text-slate-400" :aria-label="t('Muted')" />
            <Pin v-if="item.pinned" :size="12" class="shrink-0 rotate-45 text-brand-300 light:text-brand-600" :aria-label="t('Pinned')" />
            <span v-if="item.lastMessage" class="ml-auto shrink-0 text-[11px] text-white/40 light:text-slate-400">{{ formatTimeAgo(item.lastMessage.createdAt) }}</span>
          </div>
          <div class="flex items-center gap-2">
            <p v-if="typingIn(item.id)" class="flex min-w-0 items-center gap-1.5 text-xs font-medium text-brand-300 light:text-brand-600">
              <TypingDots small class="shrink-0" />
              <span class="truncate">{{ typingIn(item.id) }}</span>
            </p>
            <p v-else class="truncate text-xs" :class="item.unread ? 'font-semibold text-white/85 light:text-slate-800' : 'text-white/45 light:text-slate-500'">
              <template v-if="draftOf(item)">
                <span class="font-semibold text-rose-300 light:text-rose-600">{{ t('Draft') }}:</span> {{ draftOf(item) }}
              </template>
              <template v-else-if="item.lastMessage">
                <span v-if="isMine(item)">{{ t('You') }}: </span>
                <span v-else-if="item.lastMessage.sender && item.type !== 'direct'">{{ item.lastMessage.sender.name }}: </span>{{ t(item.lastMessage.preview) }}
              </template>
              <template v-else>{{ subtitleOf(item) }}</template>
            </p>
            <span
              v-if="item.unreadMentions"
              class="ml-auto shrink-0 rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] leading-none font-extrabold text-zinc-900"
              :title="t('{count} unread mentions', { count: item.unreadMentions })"
              :aria-label="t('{count} unread mentions', { count: item.unreadMentions })"
            >@</span>
            <span
              v-if="item.unread"
              class="ml-auto shrink-0 rounded-full px-1.75 py-0.5 text-[11px] font-bold"
              :class="item.muted ? 'bg-white/15 text-white/70 light:bg-slate-200 light:text-slate-600' : 'bg-brand-500 text-white'"
            >{{ item.unread > 99 ? '99+' : item.unread }}</span>
          </div>
        </div>
      </NuxtLink>
      </template>

      <!-- Searching also looks inside messages, across every conversation -->
      <section v-if="searchingMessages" class="mt-2" :aria-label="t('Messages')">
        <p :class="sectionLabel">
          <MessageSquareText :size="11" /> {{ t('Messages') }}
          <Loader2 v-if="messageSearchBusy" :size="11" class="animate-spin" />
        </p>
        <p v-if="messageSearchError" class="px-2.5 py-2 text-xs text-white/45 light:text-slate-500">{{ messageSearchError }}</p>
        <p v-else-if="!messageSearchBusy && !messageHits.length" class="px-2.5 py-2 text-xs text-white/45 light:text-slate-500">{{ t('No messages match.') }}</p>
        <NuxtLink
          v-for="hit in messageHits"
          :key="hit.message.id"
          :to="{ path: `/chat/${hit.conversation.id}`, query: { message: String(hit.message.id) } }"
          class="flex items-start gap-3 rounded-xl px-2.5 py-2 no-underline transition-colors hover:bg-white/5 light:hover:bg-slate-100"
        >
          <ChatAvatar :person="hit.conversation.type === 'direct' ? hit.conversation.peer : hit.message.sender" :type="hit.conversation.type === 'direct' ? 'direct' : hit.conversation.type" size="sm" />
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-1.5">
              <span class="truncate text-[12.5px] font-semibold text-slate-100 light:text-slate-900">{{ hit.conversation.type === 'support' ? t('Support') : hit.conversation.title }}</span>
              <span class="ml-auto shrink-0 text-[10.5px] text-white/40 light:text-slate-400">{{ formatTimeAgo(hit.message.createdAt) }}</span>
            </span>
            <span class="line-clamp-2 text-xs text-white/55 light:text-slate-600">
              <span v-if="hit.message.mine" class="font-semibold">{{ t('You') }}: </span>
              <span v-else-if="hit.conversation.type !== 'direct' && hit.message.sender" class="font-semibold">{{ hit.message.sender.name }}: </span>
              <template v-for="(part, index) in matchSnippet(hit.message.body ?? '', search)" :key="index"><mark v-if="part.match" class="rounded bg-brand-500/30 px-0.5 text-inherit light:bg-brand-100">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
            </span>
          </span>
        </NuxtLink>
      </section>

      <!-- The next page loads before the reader reaches the end of the list -->
      <div v-if="chat.nextCursor.value && !search" ref="moreSentinel" class="flex justify-center py-3" aria-hidden="true">
        <Loader2 :size="15" class="animate-spin text-white/35 light:text-slate-400" />
      </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import { AtSign, BellOff, CheckCheck, Eye, EyeOff, Loader2, MailPlus, MessageSquareText, MessagesSquare, Pin, Search, SearchX, Settings, SquarePen } from 'lucide-vue-next'
import type { ChatConversation, ChatSearchHit } from '~/types/chat'
import { useAppToast } from '~/composables/useAppToast'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import TypingDots from '~/components/chat/TypingDots.vue'
import { useAuthStore } from '~/composables/useAuth'
import { useChat } from '~/composables/useChat'
import { useChatDrafts } from '~/composables/useChatDrafts'
import { matchSnippet } from '~/utils/chatText'
import { formatTimeAgo } from '~/utils/dateTime'
import { inputClass, neutralAction } from '~/utils/ui'

/** My conversations, newest activity first, with unread counts and who is typing. */
const props = defineProps<{
  activeId?: number | null
}>()

defineEmits<{
  (e: 'new' | 'settings'): void
}>()

const { t } = useT()
const chat = useChat()
const chatDrafts = useChatDrafts()
onMounted(chatDrafts.load)

/** My unsent text in another conversation, shown instead of its last message. */
function draftOf(item: ChatConversation) {
  if (item.id === props.activeId) return ''
  return (chatDrafts.drafts.value[item.id] ?? '').trim().replace(/\s+/g, ' ')
}
const auth = useAuthStore()
const search = ref('')
const listScroller = ref<HTMLElement | null>(null)
const moreSentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

watch(moreSentinel, (sentinel) => {
  observer?.disconnect()
  observer = null
  if (!sentinel || !listScroller.value || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver((entries) => {
    if (entries.some(entry => entry.isIntersecting)) chat.loadConversations(true)
  }, { root: listScroller.value, rootMargin: '300px 0px' })
  observer.observe(sentinel)
})

onBeforeUnmount(() => observer?.disconnect())

const sectionLabel = 'flex items-center gap-1 px-2.5 pt-2 pb-1 text-[10.5px] font-bold tracking-wide text-white/40 uppercase light:text-slate-400'
const iconButton = 'cursor-pointer rounded-lg p-2 text-white/60 transition-colors hover:bg-white/8 hover:text-white light:text-slate-500 light:hover:bg-slate-100 light:hover:text-slate-900'

type Filter = 'all' | 'unread' | 'mentions' | 'direct' | 'groups' | 'hidden'
const filter = ref<Filter>('all')

// Conversations opened from the hidden list come back from the server still marked hidden; they stay out of here
const shown = computed(() => chat.conversations.value.filter(item => !item.hidden))

const filterOptions = computed<{ value: Filter, label: string, count?: number, icon?: Component }[]>(() => [
  { value: 'all', label: t('All') },
  { value: 'unread', label: t('Unread'), count: shown.value.filter(item => item.unread > 0).length },
  { value: 'mentions', label: t('Mentions'), icon: AtSign, count: shown.value.filter(item => item.unreadMentions > 0).length },
  { value: 'direct', label: t('Direct') },
  { value: 'groups', label: t('Groups') },
  { value: 'hidden', label: t('Hidden'), icon: EyeOff },
])

function inFilter(item: ChatConversation) {
  switch (filter.value) {
    case 'unread': return item.unread > 0
    case 'mentions': return item.unreadMentions > 0
    case 'direct': return item.type === 'direct' || item.type === 'support'
    case 'groups': return item.type === 'group' || item.type === 'course'
    default: return true
  }
}

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()
  const items = shown.value.filter(inFilter)
  return term ? items.filter(item => titleOf(item).toLowerCase().includes(term) || item.course?.title.toLowerCase().includes(term)) : items
})

// ---- Hidden conversations: loaded when their chip is picked ----

const api = useChatApi()
const toast = useAppToast()
const hiddenItems = ref<ChatConversation[]>([])
const hiddenLoading = ref(false)
const hiddenError = ref<string | null>(null)
const unhidingId = ref<number | null>(null)

const hiddenShown = computed(() => {
  const term = search.value.trim().toLowerCase()
  return term ? hiddenItems.value.filter(item => titleOf(item).toLowerCase().includes(term)) : hiddenItems.value
})

async function loadHidden() {
  hiddenLoading.value = true
  hiddenError.value = null
  try {
    hiddenItems.value = (await api.conversations(null, 50, true)).items
  } catch (err) {
    hiddenError.value = getErrorMessage(err, t('Unable to load hidden conversations'))
  } finally {
    hiddenLoading.value = false
  }
}

/** Puts a hidden conversation back in the list. */
async function unhide(item: ChatConversation) {
  unhidingId.value = item.id
  try {
    const updated = await api.updateConversation(item.id, { hidden: false })
    chat.upsertConversation(updated)
    hiddenItems.value = hiddenItems.value.filter(hidden => hidden.id !== item.id)
    toast.success(t('Back in your list'), titleOf(item))
  } catch (err) {
    toast.error(t('Not saved'), getErrorMessage(err, t('Unable to update the conversation')))
  } finally {
    unhidingId.value = null
  }
}

watch(filter, (value) => {
  if (value === 'hidden') loadHidden()
})

// ---- Searching inside messages (2+ characters, after a short pause) ----

const messageHits = ref<ChatSearchHit[]>([])
const messageSearchBusy = ref(false)
const messageSearchError = ref<string | null>(null)
const searchingMessages = computed(() => search.value.trim().length >= 2 && filter.value !== 'hidden')
let messageSearchTimer: ReturnType<typeof setTimeout> | null = null
let messageSearchId = 0

watch(searchingMessages, (active) => {
  if (!active) messageHits.value = []
})

watch(search, (value) => {
  if (messageSearchTimer) clearTimeout(messageSearchTimer)
  const term = value.trim()
  if (term.length < 2) {
    messageSearchBusy.value = false
    return
  }
  messageSearchBusy.value = true
  messageSearchTimer = setTimeout(async () => {
    const current = ++messageSearchId
    try {
      const page = await api.searchMessages({ q: term, limit: 20 })
      if (current !== messageSearchId) return
      messageHits.value = page.items
      messageSearchError.value = null
    } catch (err) {
      if (current !== messageSearchId) return
      messageHits.value = []
      messageSearchError.value = getErrorMessage(err, t('Unable to search messages'))
    } finally {
      if (current === messageSearchId) messageSearchBusy.value = false
    }
  }, 350)
})

onBeforeUnmount(() => {
  if (messageSearchTimer) clearTimeout(messageSearchTimer)
})

const emptyState = computed(() => {
  if (search.value.trim()) return { icon: SearchX, title: t('No conversations match.'), hint: t('Try another name or course.') }
  if (filter.value === 'unread') return { icon: CheckCheck, title: t(`You're all caught up`), hint: t('No unread messages.') }
  if (filter.value === 'mentions') return { icon: AtSign, title: t('No unread mentions'), hint: t('When someone @mentions you in a group or course chat, it shows here.') }
  if (filter.value === 'direct') return { icon: MessagesSquare, title: t('No direct conversations yet'), hint: t('Message a classmate or your instructor.') }
  if (filter.value === 'groups') return { icon: MessagesSquare, title: t('No groups or course chats yet'), hint: t('Start a study group or open a course chat.') }
  return { icon: MessagesSquare, title: t('No conversations yet'), hint: t('Start one with a classmate or your instructor.') }
})

function titleOf(item: ChatConversation) {
  return item.type === 'support' ? t('Support') : item.title
}

function subtitleOf(item: ChatConversation) {
  if (item.type === 'course') return t('Course chat')
  if (item.type === 'group') return item.course?.title ?? t('Study group')
  if (item.type === 'support') return t('Ask our team anything')
  return t('Say hello')
}

function isMine(item: ChatConversation) {
  const sender = item.lastMessage?.sender?.id
  return Boolean(sender && sender === auth.user?.userId)
}

function typingIn(id: number) {
  const people = chat.typing.value[id] ?? []
  if (!people.length) return ''
  return people.length === 1 ? t('{name} is typing…', { name: people[0]!.name }) : t('Several people are typing…')
}
</script>
