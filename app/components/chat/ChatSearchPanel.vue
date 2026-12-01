<template>
  <Transition
    enter-active-class="transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none"
    leave-active-class="transition-[opacity,transform] duration-150 ease-in motion-reduce:transition-none"
    enter-from-class="opacity-0 translate-x-6"
    leave-to-class="opacity-0 translate-x-6"
  >
    <aside
      v-if="isOpen"
      class="absolute inset-y-0 right-0 z-30 flex w-full flex-col border-l border-white/10 bg-[#0f1512]/98 shadow-[-18px_0_40px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl sm:w-96 light:border-slate-200 light:bg-white/98 light:shadow-[-18px_0_40px_-20px_rgba(15,23,42,0.25)]"
      :aria-label="t('Search in this conversation')"
      @keydown.esc="$emit('close')"
    >
      <div class="flex items-center gap-2 border-b border-white/8 px-3 py-2.5 light:border-slate-200">
        <label class="relative min-w-0 flex-1">
          <Search :size="15" class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-white/35 light:text-slate-400" />
          <input
            ref="inputRef"
            v-model="query"
            type="search"
            :placeholder="t('Search in this conversation')"
            :aria-label="t('Search in this conversation')"
            :class="inputClass"
            class="rounded-full! py-2! pl-10!"
          >
        </label>
        <button type="button" :class="iconButton" :title="t('Close search')" :aria-label="t('Close search')" @click="$emit('close')">
          <X :size="17" />
        </button>
      </div>

      <!-- Filters: who, what kind, when -->
      <div class="flex flex-col gap-2 border-b border-white/8 px-3 py-2.5 light:border-slate-200">
        <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t('Has')">
          <button
            v-for="option in hasOptions"
            :key="option.value ?? 'any'"
            type="button"
            :class="[chip, has === option.value ? chipOn : chipOff]"
            :aria-pressed="has === option.value"
            @click="has = option.value"
          >
            <component :is="option.icon" v-if="option.icon" :size="12" /> {{ option.label }}
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <select
            v-if="people.length"
            v-model="senderId"
            :aria-label="t('From')"
            class="h-8 max-w-44 cursor-pointer rounded-full border border-white/10 bg-white/5 px-3 text-xs text-slate-200 outline-none focus:border-brand-500/50 light:border-slate-200 light:bg-white light:text-slate-700"
          >
            <option value="">{{ t('From anyone') }}</option>
            <option v-for="person in people" :key="person.id ?? person.name" :value="person.id ?? ''">{{ person.name }}</option>
          </select>
          <label class="flex items-center gap-1 text-[11px] text-white/45 light:text-slate-500">
            {{ t('From date') }}
            <input v-model="fromDate" type="date" :max="toDate || undefined" :class="dateInput">
          </label>
          <label class="flex items-center gap-1 text-[11px] text-white/45 light:text-slate-500">
            {{ t('To date') }}
            <input v-model="toDate" type="date" :min="fromDate || undefined" :class="dateInput">
          </label>
          <button v-if="filtered" type="button" class="cursor-pointer text-[11px] font-semibold text-brand-300 hover:underline light:text-brand-700" @click="clearFilters">
            {{ t('Clear filters') }}
          </button>
        </div>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        <p v-if="!ready" class="px-3 py-10 text-center text-xs text-white/45 light:text-slate-500">
          {{ t('Type at least 2 characters, or pick a filter.') }}
        </p>
        <div v-else-if="busy && !hits.length" class="flex flex-col gap-2 p-1" aria-hidden="true">
          <div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
        </div>
        <p v-else-if="error" class="px-3 py-10 text-center text-xs text-white/45 light:text-slate-500">{{ error }}</p>
        <p v-else-if="!hits.length" class="px-3 py-10 text-center text-xs text-white/45 light:text-slate-500">{{ t('No messages match.') }}</p>
        <template v-else>
          <button
            v-for="hit in hits"
            :key="hit.message.id"
            type="button"
            class="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/5 focus-visible:bg-white/6 focus-visible:outline-none light:hover:bg-slate-100"
            @click="$emit('jump', hit.message.id)"
          >
            <ChatAvatar :person="hit.message.sender" size="sm" />
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-1.5">
                <span class="truncate text-[12px] font-semibold text-slate-100 light:text-slate-900">{{ hit.message.mine ? t('You') : hit.message.sender?.name ?? t('Deleted user') }}</span>
                <span class="ml-auto shrink-0 text-[10.5px] text-white/40 light:text-slate-400">{{ formatDateTime(hit.message.createdAt) }}</span>
              </span>
              <span v-if="hit.message.body" class="line-clamp-3 text-xs text-white/60 light:text-slate-600">
                <template v-for="(part, index) in matchSnippet(hit.message.body, query)" :key="index"><mark v-if="part.match" class="rounded bg-brand-500/30 px-0.5 text-inherit light:bg-brand-100">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
              </span>
              <span v-else class="flex items-center gap-1 text-xs text-white/45 light:text-slate-500">
                <Paperclip :size="11" /> {{ t('Sent a file') }}
              </span>
            </span>
          </button>
          <button v-if="nextCursor" type="button" :class="neutralAction" class="mx-auto mt-2 block" :disabled="busy" @click="run(true)">
            {{ busy ? t('Loading…') : t('Load older results') }}
          </button>
        </template>
      </div>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import { FileText, Image, Link2, Paperclip, Search, X } from 'lucide-vue-next'
import type { ChatConversation, ChatPerson, ChatSearchHas, ChatSearchHit } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import { useAuthStore } from '~/composables/useAuth'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { matchSnippet } from '~/utils/chatText'
import { formatDateTime } from '~/utils/dateTime'
import { inputClass, neutralAction } from '~/utils/ui'

/**
 * Search inside one conversation: text, who wrote it (direct chats and groups), what it has, and when. A hit
 * jumps to the message in the thread.
 */
const props = defineProps<{
  isOpen: boolean
  conversation: ChatConversation
}>()

defineEmits<{
  (e: 'close'): void
  (e: 'jump', messageId: number): void
}>()

const { t } = useT()
const api = useChatApi()
const auth = useAuthStore()

const iconButton = 'cursor-pointer rounded-lg p-2 text-white/60 transition-colors hover:bg-white/8 hover:text-white light:text-slate-500 light:hover:bg-slate-100 light:hover:text-slate-900'
const chip = 'inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors'
const chipOn = 'border-brand-500/60 bg-brand-500 text-white'
const chipOff = 'border-white/10 bg-white/4 text-white/60 hover:bg-white/8 hover:text-white light:border-slate-200 light:bg-white light:text-slate-600 light:hover:bg-slate-100'
const dateInput = 'h-8 rounded-full border border-white/10 bg-white/5 px-2.5 text-xs text-slate-200 outline-none [color-scheme:dark] focus:border-brand-500/50 light:border-slate-200 light:bg-white light:text-slate-700 light:[color-scheme:light]'

const inputRef = ref<HTMLInputElement | null>(null)
const query = ref('')
const has = ref<ChatSearchHas | null>(null)
const senderId = ref('')
const fromDate = ref('')
const toDate = ref('')
const hits = ref<ChatSearchHit[]>([])
const nextCursor = ref<string | null>(null)
const busy = ref(false)
const error = ref<string | null>(null)
const people = ref<ChatPerson[]>([])
let timer: ReturnType<typeof setTimeout> | null = null
let requestId = 0

const hasOptions = computed<{ value: ChatSearchHas | null, label: string, icon?: Component }[]>(() => [
  { value: null, label: t('All') },
  { value: 'file', label: t('Files'), icon: FileText },
  { value: 'image', label: t('Images'), icon: Image },
  { value: 'link', label: t('Links'), icon: Link2 },
])

const filtered = computed(() => Boolean(has.value || senderId.value || fromDate.value || toDate.value))
// Text needs 2 characters; a "has" filter is enough on its own (files carry no text)
const ready = computed(() => query.value.trim().length >= 2 || Boolean(has.value))

/** A local calendar day as the moment it starts. */
function startOf(day: string, plusDays = 0) {
  const date = new Date(`${day}T00:00:00`)
  date.setDate(date.getDate() + plusDays)
  return date.toISOString()
}

async function run(more = false) {
  if (!ready.value) {
    hits.value = []
    nextCursor.value = null
    return
  }
  const current = ++requestId
  busy.value = true
  error.value = null
  try {
    const page = await api.searchMessages({
      q: query.value.trim() || undefined,
      conversationId: props.conversation.id,
      senderId: senderId.value || undefined,
      has: has.value ?? undefined,
      from: fromDate.value ? startOf(fromDate.value) : undefined,
      // "To" includes that whole day
      to: toDate.value ? startOf(toDate.value, 1) : undefined,
      before: more ? nextCursor.value : null,
      limit: 20,
    })
    if (current !== requestId) return
    hits.value = more ? [...hits.value, ...page.items] : page.items
    nextCursor.value = page.nextCursor
  } catch (err) {
    if (current !== requestId) return
    error.value = getErrorMessage(err, t('Unable to search messages'))
  } finally {
    if (current === requestId) busy.value = false
  }
}

watch([query, has, senderId, fromDate, toDate], () => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => run(), 350)
})

function clearFilters() {
  has.value = null
  senderId.value = ''
  fromDate.value = ''
  toDate.value = ''
}

/** People to filter by: both sides of a direct chat, a group's members. Course chats are too big for a list. */
async function loadPeople() {
  const conversation = props.conversation
  const me: ChatPerson | null = auth.user ? { id: auth.user.userId, name: t('You'), avatarUrl: null, staff: false } : null
  if (conversation.type === 'direct') {
    people.value = [me, conversation.peer].filter((person): person is ChatPerson => Boolean(person?.id))
  } else if (conversation.type === 'group') {
    try {
      const members = await api.groupMembers(conversation.id)
      people.value = members.map(member => member.user.id === auth.user?.userId ? { ...member.user, name: t('You') } : member.user)
    } catch {
      people.value = []
    }
  } else {
    people.value = []
  }
}

watch(() => props.isOpen, (open) => {
  if (!open) return
  loadPeople()
  nextTick(() => inputRef.value?.focus())
}, { immediate: true })

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})
</script>
