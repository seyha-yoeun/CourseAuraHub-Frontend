<template>
  <span class="relative inline-flex shrink-0 rounded-full" aria-hidden="true">
    <span
      class="inline-flex items-center justify-center overflow-hidden rounded-full font-semibold"
      :class="[sizeClass, person?.avatarUrl ? '' : toneClass]"
    >
      <img v-if="person?.avatarUrl" :src="person.avatarUrl" alt="" class="size-full object-cover" loading="lazy" draggable="false">
      <component :is="typeIcon" v-else-if="typeIcon" :size="iconSize" />
      <span v-else>{{ size === 'xs' ? initials[0] : initials }}</span>
    </span>
    <!-- Online: a green dot on the edge, ringed in the surface colour -->
    <span
      v-if="online && size !== 'xs'"
      class="absolute right-0 bottom-0 rounded-full bg-emerald-400 ring-2 ring-[#0f1512] light:bg-emerald-500 light:ring-white"
      :class="dotClass"
    />
  </span>
</template>

<script setup lang="ts">
import { BookOpen, LifeBuoy, Users } from 'lucide-vue-next'
import type { ChatPerson, ConversationType } from '~/types/chat'

/** A person's picture or initials, or the icon of a course channel, group or support thread; a dot when online. */
const props = withDefaults(defineProps<{
  person?: ChatPerson | null
  type?: ConversationType
  // xs: the "Seen" mark under a message; lg: an empty conversation's welcome
  size?: 'xs' | 'sm' | 'md' | 'lg'
  // The person is active in chat now
  online?: boolean
}>(), {
  person: null,
  type: 'direct',
  size: 'md',
  online: false,
})

const typeIcon = computed(() => {
  if (props.type === 'course') return BookOpen
  if (props.type === 'group') return Users
  if (props.type === 'support') return LifeBuoy
  return null
})

const initials = computed(() => {
  const parts = (props.person?.name ?? '?').trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1]![0] ?? '' : '')).toUpperCase() || '?'
})

const sizeClass = computed(() => ({
  xs: 'size-3.5 text-[7px]',
  sm: 'size-8 text-[11px]',
  md: 'size-10 text-[13px]',
  lg: 'size-16 text-xl',
})[props.size])

const dotClass = computed(() => ({ xs: '', sm: 'size-2.5', md: 'size-3', lg: 'size-4 right-0.5 bottom-0.5' })[props.size])

const iconSize = computed(() => ({ xs: 8, sm: 15, md: 18, lg: 28 })[props.size])

const toneClass = computed(() => {
  if (props.type === 'course') return 'bg-blue-400/15 text-blue-300 light:bg-blue-50 light:text-blue-700'
  if (props.type === 'group') return 'bg-violet-400/15 text-violet-300 light:bg-violet-50 light:text-violet-700'
  if (props.type === 'support') return 'bg-amber-400/15 text-amber-300 light:bg-amber-50 light:text-amber-700'
  return 'bg-brand-500/15 text-brand-300 light:bg-brand-50 light:text-brand-700'
})
</script>
