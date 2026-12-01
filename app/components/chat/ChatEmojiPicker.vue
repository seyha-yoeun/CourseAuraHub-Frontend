<template>
  <div
    ref="panelRef"
    role="dialog"
    :aria-label="t('Add emoji')"
    class="w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-zinc-900/98 p-2 shadow-[0_18px_40px_-8px_rgba(0,0,0,0.7)] backdrop-blur-xl light:border-slate-200 light:bg-white light:shadow-[0_18px_40px_-8px_rgba(15,23,42,0.2)]"
    @keydown.esc.prevent.stop="$emit('close')"
  >
    <div class="max-h-64 overflow-y-auto overscroll-contain pr-0.5">
      <section v-for="section in PICKER_EMOJI" :key="section.label" class="mb-1 last:mb-0">
        <h4 class="px-1.5 pt-1 pb-1 text-[10.5px] font-bold tracking-wide text-white/40 uppercase light:text-slate-400">{{ t(section.label) }}</h4>
        <div class="grid grid-cols-8 gap-0.5">
          <button
            v-for="emoji in section.emoji"
            :key="emoji"
            type="button"
            class="flex aspect-square cursor-pointer items-center justify-center rounded-lg text-xl transition-transform duration-150 hover:scale-125 hover:bg-white/8 focus-visible:bg-white/10 focus-visible:outline-none active:scale-95 light:hover:bg-slate-100 light:focus-visible:bg-slate-100 motion-reduce:transition-none motion-reduce:hover:scale-100"
            :aria-label="emoji"
            @click="$emit('pick', emoji)"
          >
            {{ emoji }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { PICKER_EMOJI } from '~/utils/chatEmoji'

/** A small grid of emoji for the message box. Stays open for several picks; Esc or a click outside closes it. */
const emit = defineEmits<{
  (e: 'pick', emoji: string): void
  (e: 'close'): void
}>()

const { t } = useT()
const panelRef = ref<HTMLElement | null>(null)

// The button that opens the picker toggles it itself, so a press on it isn't "outside"
function onPointerDown(event: PointerEvent) {
  const target = event.target as HTMLElement
  if (panelRef.value?.contains(target) || target.closest('[data-emoji-toggle]')) return
  emit('close')
}

onMounted(() => document.addEventListener('pointerdown', onPointerDown, true))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown, true))
</script>
