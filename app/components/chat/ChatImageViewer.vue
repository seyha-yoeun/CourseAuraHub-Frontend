<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none"
      leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-if="current"
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        :aria-label="t('Image viewer')"
        tabindex="-1"
        class="fixed inset-0 z-120 flex flex-col bg-black/92 backdrop-blur-sm focus:outline-none"
        @keydown.left.prevent="move(-1)"
        @keydown.right.prevent="move(1)"
      >
        <header class="flex items-center gap-2 px-3 py-3 text-white sm:px-5">
          <p class="min-w-0 flex-1 truncate text-sm font-semibold">{{ current.fileName }}</p>
          <span v-if="images.length > 1" class="shrink-0 text-xs text-white/60 tabular-nums">{{ index + 1 }} / {{ images.length }}</span>
          <a
            :href="current.url ?? undefined"
            target="_blank"
            rel="noopener noreferrer"
            :class="iconButton"
            :title="t('Open original')"
            :aria-label="t('Open original')"
          >
            <ExternalLink :size="17" />
          </a>
          <button type="button" :class="iconButton" :title="t('Close')" :aria-label="t('Close')" @click="$emit('close')">
            <X :size="19" />
          </button>
        </header>

        <div class="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-6 sm:px-16" @click.self="$emit('close')">
          <img
            :key="current.id"
            :src="current.url ?? undefined"
            :alt="current.fileName"
            draggable="false"
            class="chat-viewer-in max-h-full max-w-full rounded-lg object-contain shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] select-none"
          >
          <template v-if="images.length > 1">
            <button type="button" :class="[iconButton, navButton]" class="left-2 sm:left-4" :aria-label="t('Previous image')" @click="move(-1)">
              <ChevronLeft :size="22" />
            </button>
            <button type="button" :class="[iconButton, navButton]" class="right-2 sm:right-4" :aria-label="t('Next image')" @click="move(1)">
              <ChevronRight :size="22" />
            </button>
          </template>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-vue-next'
import type { ChatAttachment } from '~/types/chat'
import { useModalA11y } from '~/composables/useModalA11y'

/** Full-screen view of a message's pictures: arrow keys or buttons move between them, Esc or the backdrop closes. */
const props = defineProps<{
  // The message's images; empty when closed
  images: ChatAttachment[]
  startIndex: number
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useT()
const dialogRef = ref<HTMLElement | null>(null)
const index = ref(0)

const iconButton = 'flex size-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/12 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70'
const navButton = 'absolute top-1/2 -translate-y-1/2 size-11! bg-black/40 backdrop-blur'

const current = computed(() => props.images[index.value] ?? null)

watch(() => [props.images, props.startIndex] as const, ([images, start]) => {
  index.value = Math.min(Math.max(0, start), Math.max(0, images.length - 1))
})

function move(delta: number) {
  const count = props.images.length
  if (count > 1) index.value = (index.value + delta + count) % count
}

useModalA11y({
  isOpen: computed(() => props.images.length > 0),
  dialogRef,
  onClose: () => emit('close'),
})
</script>
