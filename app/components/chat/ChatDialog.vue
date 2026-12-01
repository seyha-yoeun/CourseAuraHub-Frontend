<template>
  <Teleport to="body">
    <Transition v-bind="modalFade">
      <div v-if="isOpen" class="fixed inset-0 z-100 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md sm:p-6" @click.self="$emit('close')">
        <div
          ref="dialogRef"
          class="flex max-h-[88dvh] w-full flex-col rounded-[20px] border border-brand-500/25 bg-[#101814] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.6)] focus:outline-none light:border-brand-500/30 light:bg-white light:shadow-xl"
          :class="[wide ? 'max-w-160' : 'max-w-120', fixedHeight && 'h-[min(88dvh,720px)]']"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          tabindex="-1"
        >
          <div class="flex items-start justify-between gap-3 border-b border-white/8 px-5 py-4 light:border-slate-200">
            <div class="min-w-0">
              <h3 :id="titleId" class="text-lg leading-tight font-bold text-slate-50 light:text-slate-900">{{ title }}</h3>
              <p v-if="description" class="mt-1 text-[13px] leading-relaxed text-white/50 light:text-slate-600">{{ description }}</p>
            </div>
            <button
              type="button"
              class="cursor-pointer rounded-lg p-1.5 text-white/50 transition-colors hover:bg-white/8 hover:text-white light:text-slate-500 light:hover:bg-slate-100 light:hover:text-slate-900"
              :aria-label="t('Close')"
              @click="$emit('close')"
            >
              <X :size="18" />
            </button>
          </div>
          <!-- A fixed-height dialog lets its content decide what scrolls, so switching views never resizes it -->
          <div class="min-h-0 flex-1 px-5 py-4" :class="fixedHeight ? 'flex flex-col' : 'overflow-y-auto'">
            <slot />
          </div>
          <div v-if="$slots.footer" class="flex flex-col-reverse gap-2.5 border-t border-white/8 px-5 py-3.5 sm:flex-row sm:justify-end light:border-slate-200">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { useModalA11y } from '~/composables/useModalA11y'

/** The chat screens' dialog frame: title, scrolling body and an optional footer of buttons. */
const props = defineProps<{
  isOpen: boolean
  title: string
  description?: string
  wide?: boolean
  fixedHeight?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useT()
const dialogRef = ref<HTMLElement | null>(null)
const titleId = `chat-dialog-${useId()}`

useModalA11y({
  isOpen: computed(() => props.isOpen),
  dialogRef,
  onClose: () => emit('close'),
})

const modalFade = {
  enterActiveClass: 'transition-opacity duration-250 ease-out',
  leaveActiveClass: 'transition-opacity duration-250 ease-out',
  enterFromClass: 'opacity-0',
  leaveToClass: 'opacity-0',
}
</script>
