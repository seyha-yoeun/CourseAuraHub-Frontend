<template>
  <div
    role="group"
    :aria-label="t('React')"
    class="flex items-center gap-0.5"
    :class="embedded
      ? 'border-b border-white/8 px-0.5 pt-0.5 pb-1.5 mb-1 light:border-slate-200'
      : 'rounded-full border border-white/10 bg-zinc-900/95 p-1 shadow-[0_14px_32px_-10px_rgba(0,0,0,0.7)] backdrop-blur-xl light:border-slate-200 light:bg-white light:shadow-[0_14px_32px_-10px_rgba(15,23,42,0.25)]'"
    @keydown.left.prevent.stop="move(-1)"
    @keydown.right.prevent.stop="move(1)"
  >
    <button
      v-for="(emoji, index) in REACTIONS"
      :key="emoji"
      :ref="(el) => { buttons[index] = el as HTMLButtonElement | null }"
      type="button"
      class="flex size-9 cursor-pointer items-center justify-center rounded-full text-[22px] leading-none transition-[transform,background-color] duration-150 hover:-translate-y-1 hover:scale-125 focus-visible:bg-white/10 focus-visible:outline-none active:scale-95 light:focus-visible:bg-slate-100 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100"
      :class="emoji === chosen && 'bg-brand-500/25 light:bg-brand-100'"
      :aria-label="t('React with {emoji}', { emoji })"
      :aria-pressed="emoji === chosen"
      @click="$emit('pick', emoji)"
    >
      <span class="chat-reaction-pop inline-block" :style="{ animationDelay: `${index * 30}ms` }">{{ emoji }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { REACTIONS } from '~/utils/chatEmoji'

/** The six reactions in a row. Picking the one already chosen takes it back. Left and right arrows move along. */
withDefaults(defineProps<{
  // My current reaction, highlighted
  chosen?: string | null
  // Inside the message menu (a row above its items) rather than a floating pill
  embedded?: boolean
}>(), {
  chosen: null,
  embedded: false,
})

defineEmits<{
  (e: 'pick', emoji: string): void
}>()

const { t } = useT()
const buttons: (HTMLButtonElement | null)[] = []

function move(delta: number) {
  const current = buttons.findIndex(button => button === document.activeElement)
  const next = ((current < 0 ? 0 : current + delta) + REACTIONS.length) % REACTIONS.length
  buttons[next]?.focus()
}

defineExpose({ focus: () => buttons[0]?.focus() })
</script>
