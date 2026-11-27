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
          <span v-if="items.length > 1" class="shrink-0 text-xs text-white/60 tabular-nums">{{ index + 1 }} / {{ items.length }}</span>
          <button
            v-if="!isPdf"
            type="button"
            :class="iconButton"
            :title="zoomed ? t('Fit to screen') : t('Actual size')"
            :aria-label="zoomed ? t('Fit to screen') : t('Actual size')"
            :aria-pressed="zoomed"
            @click="zoomed = !zoomed"
          >
            <ZoomOut v-if="zoomed" :size="17" /><ZoomIn v-else :size="17" />
          </button>
          <a
            v-if="current.downloadUrl ?? current.url"
            :href="current.downloadUrl ?? current.url ?? undefined"
            :download="current.fileName"
            :class="iconButton"
            :title="t('Download')"
            :aria-label="t('Download')"
          >
            <Download :size="17" />
          </a>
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

        <div
          class="relative flex min-h-0 flex-1 px-3 pb-3 sm:px-16"
          :class="zoomed && !isPdf ? 'items-start justify-start overflow-auto' : 'items-center justify-center'"
          @click.self="$emit('close')"
        >
          <!-- PDFs in the browser's own reader -->
          <iframe
            v-if="isPdf"
            :key="`pdf-${current.id}`"
            :src="current.url ?? undefined"
            :title="current.fileName"
            class="chat-viewer-in size-full max-w-5xl rounded-lg bg-white"
          />
          <img
            v-else
            :key="current.id"
            :src="current.url ?? undefined"
            :alt="current.caption || current.fileName"
            draggable="false"
            class="chat-viewer-in rounded-lg shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] select-none"
            :class="zoomed ? 'max-w-none cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in object-contain'"
            @click="zoomed = !zoomed"
          >
          <template v-if="items.length > 1">
            <button type="button" :class="[iconButton, navButton]" class="left-2 sm:left-4" :aria-label="t('Previous image')" @click="move(-1)">
              <ChevronLeft :size="22" />
            </button>
            <button type="button" :class="[iconButton, navButton]" class="right-2 sm:right-4" :aria-label="t('Next image')" @click="move(1)">
              <ChevronRight :size="22" />
            </button>
          </template>
        </div>

        <p v-if="current.caption" class="mx-auto max-w-2xl px-4 pb-5 text-center text-sm leading-relaxed text-white/85">{{ current.caption }}</p>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight, Download, ExternalLink, X, ZoomIn, ZoomOut } from 'lucide-vue-next'
import type { ChatAttachment } from '~/types/chat'
import { useModalA11y } from '~/composables/useModalA11y'

/**
 * Full-screen view of a message's pictures and PDFs: arrow keys or buttons move between them, a click on a picture
 * zooms to its actual size, Esc or the backdrop closes. Captions show underneath; files can be downloaded.
 */
const props = defineProps<{
  // The message's pictures and PDFs; empty when closed
  items: ChatAttachment[]
  startIndex: number
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useT()
const dialogRef = ref<HTMLElement | null>(null)
const index = ref(0)
const zoomed = ref(false)

const iconButton = 'flex size-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/12 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70'
const navButton = 'absolute top-1/2 -translate-y-1/2 size-11! bg-black/40 backdrop-blur'

const current = computed(() => props.items[index.value] ?? null)
const isPdf = computed(() => current.value?.contentType === 'application/pdf')

watch(() => [props.items, props.startIndex] as const, ([items, start]) => {
  index.value = Math.min(Math.max(0, start), Math.max(0, items.length - 1))
  zoomed.value = false
})

function move(delta: number) {
  const count = props.items.length
  if (count < 2) return
  index.value = (index.value + delta + count) % count
  zoomed.value = false
}

useModalA11y({
  isOpen: computed(() => props.items.length > 0),
  dialogRef,
  onClose: () => emit('close'),
})
</script>
