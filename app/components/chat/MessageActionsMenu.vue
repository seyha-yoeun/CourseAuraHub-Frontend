<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-[opacity,transform] duration-120 ease-out motion-reduce:transition-none"
      leave-active-class="transition-[opacity,transform] duration-100 ease-in motion-reduce:transition-none"
      enter-from-class="opacity-0 scale-95"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="anchor"
        ref="menuRef"
        role="menu"
        :aria-label="label ?? t('Message actions')"
        class="fixed z-110"
        :class="[
          placeAbove ? 'origin-bottom' : 'origin-top',
          items.length && 'min-w-44 rounded-xl border border-white/10 bg-zinc-900/98 p-1 shadow-[0_18px_40px_-8px_rgba(0,0,0,0.7)] backdrop-blur-xl light:border-slate-200 light:bg-white light:shadow-[0_18px_40px_-8px_rgba(15,23,42,0.2)]',
        ]"
        :style="position"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.esc.prevent="$emit('close')"
        @keydown.tab.prevent="$emit('close')"
      >
        <!-- With items, the reactions are a row on top; alone, they are a floating pill -->
        <ReactionBar
          v-if="showReactions"
          ref="reactionBar"
          :chosen="chosenReaction"
          :embedded="items.length > 0"
          @pick="pickReaction"
        />
        <button
          v-for="(item, index) in items"
          :key="item.key"
          :ref="(el) => { itemRefs[index] = el as HTMLButtonElement | null }"
          type="button"
          role="menuitem"
          class="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors focus-visible:outline-none"
          :class="item.danger
            ? 'text-rose-300 hover:bg-rose-500/12 focus-visible:bg-rose-500/12 light:text-rose-600 light:hover:bg-rose-50 light:focus-visible:bg-rose-50'
            : 'text-slate-100 hover:bg-white/8 focus-visible:bg-white/8 light:text-slate-800 light:hover:bg-slate-100 light:focus-visible:bg-slate-100'"
          @click="choose(item)"
        >
          <component :is="item.icon" :size="15" class="shrink-0 opacity-80" />
          {{ item.label }}
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import type { ChatMenuAnchor, ChatMessageAction } from '~/types/chat'
import ReactionBar from '~/components/chat/ReactionBar.vue'

const MENU_GAP = 6
const VIEWPORT_MARGIN = 8

/**
 * The menu a message's ⋯ button, right-click or long-press opens (and the conversation header's ⋯). Rendered on top
 * of the page (so the scrolling thread can't clip it), next to what opened it, flipping above it near the bottom of
 * the screen. Buttons marked data-menu-trigger toggle a menu themselves, so pressing one doesn't count as outside.
 */
const props = defineProps<{
  // Where the menu opens: the message's box on screen; null when closed
  anchor: ChatMenuAnchor | null
  items: ChatMessageAction[]
  // Accessible name; "Message actions" by default
  label?: string
  // The six reactions above the items (or on their own when there are no items)
  showReactions?: boolean
  chosenReaction?: string | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'react', emoji: string): void
}>()

const { t } = useT()
const menuRef = ref<HTMLElement | null>(null)
const itemRefs: (HTMLButtonElement | null)[] = []
const reactionBar = ref<InstanceType<typeof ReactionBar> | null>(null)
const menuHeight = ref(0)
let previouslyFocused: HTMLElement | null = null

const placeAbove = computed(() => {
  const anchor = props.anchor
  if (!anchor || !import.meta.client) return false
  return anchor.bottom + MENU_GAP + menuHeight.value > window.innerHeight - VIEWPORT_MARGIN && anchor.top > menuHeight.value + MENU_GAP
})

const position = computed(() => {
  const anchor = props.anchor
  if (!anchor || !import.meta.client) return {}
  const vertical = placeAbove.value
    ? { bottom: `${Math.max(VIEWPORT_MARGIN, window.innerHeight - anchor.top + MENU_GAP)}px` }
    : { top: `${Math.min(anchor.bottom + MENU_GAP, window.innerHeight - VIEWPORT_MARGIN - menuHeight.value)}px` }
  // Lines up with the message's own side: my messages are on the right
  const horizontal = anchor.alignEnd
    ? { right: `${Math.max(VIEWPORT_MARGIN, window.innerWidth - anchor.right)}px` }
    : { left: `${Math.max(VIEWPORT_MARGIN, anchor.left)}px` }
  return { ...vertical, ...horizontal }
})

function choose(item: ChatMessageAction) {
  emit('close')
  item.run()
}

// The reaction goes first, while the parent still knows which message the menu is for
function pickReaction(emoji: string) {
  emit('react', emoji)
  emit('close')
}

/** The first thing to focus: the first item, or the first reaction when there are no items. */
function focusFirst() {
  if (props.items.length) itemRefs[0]?.focus()
  else reactionBar.value?.focus()
}

function move(delta: number) {
  if (!props.items.length) return
  const current = itemRefs.findIndex(element => element === document.activeElement)
  const next = (current + delta + props.items.length) % props.items.length
  itemRefs[next]?.focus()
}

function onPointerDown(event: PointerEvent) {
  const target = event.target as HTMLElement
  if (menuRef.value?.contains(target) || target.closest?.('[data-menu-trigger]')) return
  emit('close')
}

function onViewportChange() {
  emit('close')
}

watch(() => props.anchor, async (anchor, previous) => {
  if (!import.meta.client) return
  if (anchor && !previous) {
    previouslyFocused = document.activeElement as HTMLElement | null
    await nextTick()
    menuHeight.value = menuRef.value?.offsetHeight ?? 0
    focusFirst()
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('resize', onViewportChange)
    // Scrolling the thread moves the message away from the menu
    document.addEventListener('scroll', onViewportChange, true)
  } else if (!anchor && previous) {
    cleanup()
    previouslyFocused?.focus?.()
  } else if (anchor && previous && anchor !== previous) {
    // Moved straight to another message: its items may differ
    await nextTick()
    menuHeight.value = menuRef.value?.offsetHeight ?? 0
    focusFirst()
  }
})

function cleanup() {
  document.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('resize', onViewportChange)
  document.removeEventListener('scroll', onViewportChange, true)
}

onBeforeUnmount(cleanup)
</script>
