<template>
  <div class="flex min-h-0 flex-col gap-2">
    <label class="relative block">
      <Search :size="15" class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-white/35 light:text-slate-400" />
      <input v-model="search" type="search" :placeholder="t('Search conversations')" :aria-label="t('Search conversations')" :class="inputClass" class="rounded-full! pl-10!">
    </label>

    <div v-if="!chat.loaded.value" class="flex flex-col gap-2" aria-hidden="true">
      <div v-for="n in 4" :key="n" class="h-12 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
    </div>
    <p v-else-if="!choices.length" class="py-6 text-center text-[13px] text-white/45 light:text-slate-500">
      {{ search ? t('No conversations match.') : t('No conversations you can write in yet.') }}
    </p>
    <ul v-else class="flex max-h-72 flex-col gap-0.5 overflow-y-auto overscroll-contain">
      <li v-for="item in choices" :key="item.id">
        <label
          class="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition-colors"
          :class="[
            isPicked(item.id) ? 'bg-brand-500/10 light:bg-brand-50' : 'hover:bg-white/5 light:hover:bg-slate-100',
            !isPicked(item.id) && modelValue.length >= max && 'cursor-not-allowed opacity-50',
          ]"
        >
          <input
            type="checkbox"
            class="peer sr-only"
            :checked="isPicked(item.id)"
            :disabled="!isPicked(item.id) && modelValue.length >= max"
            @change="toggle(item.id)"
          >
          <ChatAvatar :person="item.peer" :type="item.type" size="sm" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ item.type === 'support' ? t('Support') : item.title }}</span>
            <span class="block truncate text-[11px] text-white/45 light:text-slate-500">{{ kindOf(item) }}</span>
          </span>
          <span
            class="flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400/60"
            :class="isPicked(item.id) ? 'border-brand-500 bg-brand-500 text-white' : 'border-white/25 light:border-slate-300'"
            aria-hidden="true"
          >
            <Check v-if="isPicked(item.id)" :size="12" :stroke-width="3" />
          </span>
        </label>
      </li>
    </ul>
    <p class="text-right text-[11px] text-white/40 light:text-slate-400">{{ t('{count} of {max} picked', { count: modelValue.length, max }) }}</p>
  </div>
</template>

<script setup lang="ts">
import { Check, Search } from 'lucide-vue-next'
import type { ChatConversation } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import { useChat } from '~/composables/useChat'
import { inputClass } from '~/utils/ui'

/** Picks a few of my conversations I can write in (sharing, forwarding), most recent first. */
const props = withDefaults(defineProps<{
  modelValue: number[]
  max?: number
  // Conversations not to offer, such as the one a message comes from
  excludeIds?: number[]
}>(), {
  max: 5,
  excludeIds: () => [],
})

const emit = defineEmits<{
  (e: 'update:modelValue', ids: number[]): void
}>()

const { t } = useT()
const chat = useChat()
const search = ref('')

const choices = computed(() => {
  const term = search.value.trim().toLowerCase()
  return chat.conversations.value
    .filter(item => item.canSend && !item.hidden && !props.excludeIds.includes(item.id))
    .filter(item => !term || item.title.toLowerCase().includes(term) || item.course?.title.toLowerCase().includes(term))
})

function kindOf(item: ChatConversation) {
  if (item.type === 'direct') return t('Direct message')
  if (item.type === 'group') return item.course ? t('Study group · {course}', { course: item.course.title }) : t('Study group')
  if (item.type === 'course') return t('Course chat')
  return t('Support')
}

function isPicked(id: number) {
  return props.modelValue.includes(id)
}

function toggle(id: number) {
  emit('update:modelValue', isPicked(id) ? props.modelValue.filter(item => item !== id) : [...props.modelValue, id])
}

onMounted(() => {
  if (!chat.loaded.value) chat.loadConversations()
})
</script>
