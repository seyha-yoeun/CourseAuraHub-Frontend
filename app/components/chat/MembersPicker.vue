<template>
  <div class="flex flex-col gap-2.5">
    <label class="relative block">
      <Search :size="15" class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-white/35 light:text-slate-400" />
      <input v-model="query" type="search" :placeholder="t('Search by first name')" :aria-label="t('Search people in this course')" :class="inputClass" class="rounded-full! pl-10!">
    </label>

    <!-- Who's picked so far, removable without scrolling back to them -->
    <TransitionGroup
      v-if="multiple && picked.length"
      tag="div"
      class="flex flex-wrap gap-1.5"
      enter-active-class="transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none"
      leave-active-class="transition-[opacity,transform] duration-100 ease-in motion-reduce:transition-none"
      enter-from-class="opacity-0 scale-90"
      leave-to-class="opacity-0 scale-90"
    >
      <span
        v-for="person in picked"
        :key="person.id ?? person.name"
        class="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/12 py-0.5 pr-0.5 pl-1 text-xs font-semibold text-brand-200 light:border-brand-200 light:bg-brand-50 light:text-brand-800"
      >
        <ChatAvatar :person="person" size="xs" />
        <span class="max-w-32 truncate">{{ person.name }}</span>
        <button type="button" class="flex size-5 cursor-pointer items-center justify-center rounded-full hover:bg-brand-500/25" :aria-label="t('Remove {name}', { name: person.name })" @click="toggle(person)">
          <X :size="11" />
        </button>
      </span>
    </TransitionGroup>

    <div v-if="loading && !people.length" class="flex flex-col gap-2">
      <div v-for="n in 4" :key="n" class="flex items-center gap-3 px-2.5 py-1.5">
        <div class="size-8 animate-pulse rounded-full bg-white/6 light:bg-slate-200/70" />
        <div class="h-3 w-32 animate-pulse rounded-full bg-white/6 light:bg-slate-200/70" />
      </div>
    </div>
    <p v-else-if="error" class="py-6 text-center text-[13px] text-white/45 light:text-slate-500">{{ error }}</p>
    <p v-else-if="!visible.length" class="py-6 text-center text-[13px] text-white/45 light:text-slate-500">
      {{ query ? t('Nobody in this course matches.') : t('Nobody else is in this course yet.') }}
    </p>

    <ul v-else class="flex flex-col gap-0.5">
      <li v-for="person in visible" :key="person.id ?? person.name">
        <!-- Picking several: the whole row ticks, with a round check -->
        <label
          v-if="multiple"
          class="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition-colors"
          :class="[
            isSelected(person) ? 'bg-brand-500/10 light:bg-brand-50' : 'hover:bg-white/5 light:hover:bg-slate-100',
            !isSelected(person) && selectedIds.length >= max && 'cursor-not-allowed opacity-50',
          ]"
        >
          <input
            type="checkbox"
            class="peer sr-only"
            :checked="isSelected(person)"
            :disabled="!isSelected(person) && selectedIds.length >= max"
            @change="toggle(person)"
          >
          <ChatAvatar :person="person" size="sm" />
          <span class="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-100 light:text-slate-900">{{ person.name }}</span>
          <span v-if="person.staff" :class="staffBadge">{{ t('Staff') }}</span>
          <span
            class="flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400/60"
            :class="isSelected(person) ? 'border-brand-500 bg-brand-500 text-white' : 'border-white/25 light:border-slate-300'"
            aria-hidden="true"
          >
            <Check v-if="isSelected(person)" :size="12" :stroke-width="3" />
          </span>
        </label>

        <!-- Picking one: the whole row is the button -->
        <button
          v-else
          type="button"
          class="group flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/5 focus-visible:bg-white/6 focus-visible:outline-none disabled:cursor-wait light:hover:bg-slate-100 light:focus-visible:bg-slate-100"
          :disabled="busyId !== null"
          :aria-label="`${actionLabel}: ${person.name}`"
          @click="$emit('pick', person)"
        >
          <ChatAvatar :person="person" size="sm" />
          <span class="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-100 light:text-slate-900">{{ person.name }}</span>
          <span v-if="person.staff" :class="staffBadge">{{ t('Staff') }}</span>
          <span
            class="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/6 text-white/50 transition-colors group-hover:bg-brand-500 group-hover:text-white light:bg-slate-100 light:text-slate-500"
            aria-hidden="true"
          >
            <Loader2 v-if="busyId === person.id" :size="15" class="animate-spin" />
            <MessageCircle v-else :size="15" />
          </span>
        </button>
      </li>
    </ul>

    <button v-if="cursor && !error" type="button" :class="neutralAction" class="self-center" :disabled="loading" @click="load(true)">
      {{ loading ? t('Loading…') : t('Load more') }}
    </button>
    <p v-if="multiple" class="text-right text-[11px] text-white/40 light:text-slate-400">{{ t('{count} of {max} picked', { count: selectedIds.length, max }) }}</p>
  </div>
</template>

<script setup lang="ts">
import { Check, Loader2, MessageCircle, Search, X } from 'lucide-vue-next'
import type { ChatPerson } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { inputClass, neutralAction } from '~/utils/ui'

// First pages by course and search, so a picker that reopens (switching tabs) shows its list at once
const firstPages = new Map<string, { items: ChatPerson[], cursor: string | null }>()
const MAX_CACHED = 30

/**
 * People in a course I can message or invite. Searches by first name (staff by full name too), never by email.
 * With multiple, it's a checklist bound to selectedIds; otherwise each row has one action button.
 */
const props = withDefaults(defineProps<{
  courseSlug: string
  multiple?: boolean
  selectedIds?: string[]
  // People already in the group, shown but not offered
  excludeIds?: string[]
  max?: number
  actionLabel?: string
  busyId?: string | null
}>(), {
  multiple: false,
  selectedIds: () => [],
  excludeIds: () => [],
  max: 20,
  actionLabel: 'Message',
  busyId: null,
})

const emit = defineEmits<{
  (e: 'pick', person: ChatPerson): void
  (e: 'update:selectedIds', ids: string[]): void
}>()

const { t } = useT()
const api = useChatApi()
const query = ref('')
const people = ref<ChatPerson[]>([])
const cursor = ref<string | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
let timer: ReturnType<typeof setTimeout> | null = null
let requestId = 0

const staffBadge = 'rounded bg-brand-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-brand-300 light:bg-brand-50 light:text-brand-700'
const visible = computed(() => people.value.filter(person => person.id && !props.excludeIds.includes(person.id)))

// Everyone seen in any search, so picked people keep their names when a new search hides them
const known = ref(new Map<string, ChatPerson>())
watch(people, (list) => {
  list.forEach((person) => {
    if (person.id) known.value.set(person.id, person)
  })
})
const picked = computed(() => props.selectedIds.flatMap((id) => {
  const person = known.value.get(id)
  return person ? [person] : []
}))

function isSelected(person: ChatPerson) {
  return Boolean(person.id && props.selectedIds.includes(person.id))
}

function toggle(person: ChatPerson) {
  if (!person.id) return
  emit('update:selectedIds', isSelected(person)
    ? props.selectedIds.filter(id => id !== person.id)
    : [...props.selectedIds, person.id])
}

async function load(more = false) {
  const current = ++requestId
  const key = `${props.courseSlug}|${query.value.trim().toLowerCase()}`
  const cached = more ? undefined : firstPages.get(key)
  if (cached) {
    // Show what we had straight away; the fresh copy replaces it quietly
    people.value = cached.items
    cursor.value = cached.cursor
  }
  loading.value = !cached
  error.value = null
  try {
    const page = await api.courseMembers(props.courseSlug, query.value.trim() || undefined, more ? cursor.value : null)
    if (current !== requestId) return
    people.value = more ? [...people.value, ...page.items] : page.items
    cursor.value = page.nextCursor
    if (!more) {
      firstPages.delete(key)
      firstPages.set(key, { items: page.items, cursor: page.nextCursor })
      if (firstPages.size > MAX_CACHED) firstPages.delete(firstPages.keys().next().value!)
    }
  } catch (err) {
    if (current === requestId && !cached) error.value = getErrorMessage(err, t('Unable to load course members'))
  } finally {
    if (current === requestId) loading.value = false
  }
}

watch(query, () => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => load(), 300)
})

watch(() => props.courseSlug, () => {
  query.value = ''
  people.value = []
  cursor.value = null
  load()
}, { immediate: true })

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})
</script>
