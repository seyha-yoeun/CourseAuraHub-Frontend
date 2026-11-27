<template>
  <div class="border-t border-white/8 bg-white/2 px-3 pt-2.5 pb-3 sm:px-4 light:border-slate-200 light:bg-white">
    <p v-if="disabledReason" class="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-[13px] text-white/55 light:border-slate-200 light:bg-slate-50 light:text-slate-600">
      <Lock :size="14" class="shrink-0" /> {{ t(disabledReason) }}
    </p>

    <form v-else @submit.prevent="submit">
      <Transition
        enter-active-class="transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none"
        leave-active-class="transition-[opacity,transform] duration-100 ease-in motion-reduce:transition-none"
        enter-from-class="opacity-0 translate-y-1"
        leave-to-class="opacity-0 translate-y-1"
      >
        <div v-if="editing" class="mb-2 flex items-center gap-2.5 rounded-2xl border-l-[3px] border-amber-400 bg-amber-400/8 py-2 pr-2 pl-3 light:bg-amber-50">
          <Pencil :size="15" class="shrink-0 text-amber-300 light:text-amber-600" />
          <div class="min-w-0 flex-1 text-xs">
            <p class="font-semibold text-amber-300 light:text-amber-700">{{ t('Editing message') }}</p>
            <p class="truncate text-white/60 light:text-slate-600">{{ editing.body?.trim() || t('Sent a file') }}</p>
          </div>
          <button type="button" class="cursor-pointer rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white light:text-slate-500 light:hover:bg-slate-200" :aria-label="t('Cancel editing')" @click="$emit('cancel-edit')">
            <X :size="14" />
          </button>
        </div>
        <div v-else-if="replyTo" class="mb-2 flex items-center gap-2.5 rounded-2xl border-l-[3px] border-brand-400 bg-brand-500/8 py-2 pr-2 pl-3 light:bg-brand-50">
          <Reply :size="15" class="shrink-0 text-brand-300 light:text-brand-600" />
          <div class="min-w-0 flex-1 text-xs">
            <p class="font-semibold text-brand-300 light:text-brand-700">{{ t('Replying to {name}', { name: replyTo.sender?.name ?? t('Deleted user') }) }}</p>
            <p class="truncate text-white/60 light:text-slate-600">{{ replyPreview }}</p>
          </div>
          <button type="button" class="cursor-pointer rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white light:text-slate-500 light:hover:bg-slate-200" :aria-label="t('Cancel reply')" @click="$emit('cancel-reply')">
            <X :size="14" />
          </button>
        </div>
      </Transition>

      <!-- Files going with the next message: pictures as thumbnails, with an upload ring while they upload -->
      <ul v-if="files.length" class="mb-2 flex gap-2 overflow-x-auto pt-1 pb-1">
        <li
          v-for="file in files"
          :key="file.key"
          class="relative size-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5 light:border-slate-200 light:bg-slate-50"
          :title="file.name"
        >
          <img v-if="file.previewUrl" :src="file.previewUrl" :alt="file.name" class="size-full object-cover">
          <div v-else class="flex size-full flex-col items-center justify-center gap-1 bg-rose-500/12 text-rose-300 light:bg-rose-50 light:text-rose-600">
            <FileText :size="18" />
            <span class="max-w-full truncate px-1.5 text-[9.5px] font-semibold">{{ file.name }}</span>
          </div>
          <div v-if="file.progress !== null" class="absolute inset-0 flex items-center justify-center bg-black/45" role="progressbar" :aria-label="t('Uploading {name}', { name: file.name })" :aria-valuenow="file.progress" aria-valuemin="0" aria-valuemax="100">
            <svg viewBox="0 0 36 36" class="size-8 -rotate-90" aria-hidden="true">
              <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="3" />
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke="white"
                stroke-width="3"
                stroke-linecap="round"
                :stroke-dasharray="RING"
                :stroke-dashoffset="RING * (1 - file.progress / 100)"
                class="transition-[stroke-dashoffset] duration-200"
              />
            </svg>
          </div>
          <button
            type="button"
            class="absolute top-1 right-1 flex size-5 cursor-pointer items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/85"
            :aria-label="t('Remove {name}', { name: file.name })"
            @click="removeFile(file.key)"
          >
            <X :size="11" />
          </button>
        </li>
      </ul>

      <!-- Formatting: wraps the selected text, so nobody has to remember the marks -->
      <Transition
        enter-active-class="transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none"
        leave-active-class="transition-[opacity,transform] duration-100 ease-in motion-reduce:transition-none"
        enter-from-class="opacity-0 translate-y-1"
        leave-to-class="opacity-0 translate-y-1"
      >
        <div v-if="formatBarOpen" class="mb-2 flex flex-wrap items-center gap-0.5 rounded-xl border border-white/10 bg-white/4 p-1 light:border-slate-200 light:bg-slate-50" role="toolbar" :aria-label="t('Formatting')">
          <button
            v-for="format in formats"
            :key="format.key"
            type="button"
            :class="capsuleButton"
            class="size-8!"
            :title="`${t(format.label)} (${format.hint})`"
            :aria-label="t(format.label)"
            @mousedown.prevent
            @click="wrapSelection(format.before, format.after, format.placeholder)"
          >
            <component :is="format.icon" :size="15" />
          </button>
          <span class="ml-auto pr-2 text-[10.5px] text-white/35 light:text-slate-400">{{ t('Select text, then pick a style') }}</span>
        </div>
      </Transition>

      <div class="flex items-end gap-2">
        <!-- One capsule: attach, emoji and the growing text box -->
        <div class="relative flex min-w-0 flex-1 items-end gap-0.5 rounded-[22px] border border-white/10 bg-white/5 py-1 pr-1.5 pl-1 transition-[border-color,box-shadow,background-color] duration-200 focus-within:border-brand-500/50 focus-within:bg-white/7 focus-within:ring-3 focus-within:ring-brand-500/15 light:border-slate-300 light:bg-slate-50 light:focus-within:border-brand-500 light:focus-within:bg-white">
          <button
            type="button"
            :class="capsuleButton"
            :disabled="files.length >= MAX_FILES || Boolean(editing)"
            :title="t('Attach a file')"
            :aria-label="t('Attach a file')"
            @click="fileInput?.click()"
          >
            <Paperclip :size="18" />
          </button>
          <input ref="fileInput" type="file" class="hidden" :accept="ACCEPT" multiple @change="pickFiles">

          <button
            type="button"
            :class="[capsuleButton, formatBarOpen && 'bg-white/10 text-white light:bg-slate-200 light:text-slate-800']"
            :title="t('Formatting')"
            :aria-label="t('Formatting')"
            :aria-expanded="formatBarOpen"
            @click="formatBarOpen = !formatBarOpen"
          >
            <TypeIcon :size="17" />
          </button>

          <button
            type="button"
            data-emoji-toggle
            :class="[capsuleButton, pickerOpen && 'bg-white/10 text-white light:bg-slate-200 light:text-slate-800']"
            :title="t('Add emoji')"
            :aria-label="t('Add emoji')"
            :aria-expanded="pickerOpen"
            @click="pickerOpen = !pickerOpen"
          >
            <Smile :size="18" />
          </button>

          <Transition
            enter-active-class="transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none"
            leave-active-class="transition-[opacity,transform] duration-100 ease-in motion-reduce:transition-none"
            enter-from-class="opacity-0 translate-y-1 scale-95"
            leave-to-class="opacity-0 translate-y-1 scale-95"
          >
            <ChatEmojiPicker v-if="pickerOpen" class="absolute bottom-full left-0 z-30 mb-2 origin-bottom-left" @pick="insertEmoji" @close="closePicker" />
          </Transition>

          <textarea
            ref="textarea"
            v-model="text"
            rows="1"
            :maxlength="MAX_LENGTH"
            :placeholder="t('Write a message…')"
            :aria-label="t('Message')"
            class="max-h-40 min-h-9 min-w-0 flex-1 resize-none bg-transparent px-1.5 py-2 text-[13.5px] leading-snug text-slate-100 outline-none placeholder:text-white/30 light:text-slate-900 light:placeholder:text-slate-400"
            @keydown.enter.exact.prevent="submit"
            @keydown.esc="onEscape"
            @keydown.up="onArrowUp"
            @input="onInput"
            @paste="onPaste"
          />
        </div>

        <!-- Send when there is something to send; otherwise a quick 👍 -->
        <Transition
          mode="out-in"
          enter-active-class="transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none"
          leave-active-class="transition-[opacity,transform] duration-100 ease-in motion-reduce:transition-none"
          enter-from-class="opacity-0 scale-50 -rotate-45"
          leave-to-class="opacity-0 scale-50"
        >
          <button
            v-if="hasContent"
            key="send"
            type="submit"
            class="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-brand-700 text-white shadow-[0_6px_16px_-8px_rgba(14,124,90,0.9)] transition-[transform,opacity] duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
            :disabled="!canSend"
            :title="editing ? t('Save') : t('Send')"
            :aria-label="editing ? t('Save') : t('Send')"
          >
            <Check v-if="editing" :size="19" :stroke-width="2.5" />
            <SendHorizontal v-else :size="18" />
          </button>
          <button
            v-else
            key="like"
            type="button"
            class="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[26px] leading-none transition-transform duration-150 hover:scale-115 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 active:scale-90 motion-reduce:transition-none"
            :title="t('Send a thumbs up')"
            :aria-label="t('Send a thumbs up')"
            @click="$emit('send', '👍', [])"
          >
            👍
          </button>
        </Transition>
      </div>
      <p v-if="text.length > MAX_LENGTH - 300" class="mt-1 pr-14 text-right text-[11px] text-white/40 light:text-slate-400">{{ text.length }} / {{ MAX_LENGTH }}</p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { Bold, Check, Code, FileText, Italic, Lock, Paperclip, Pencil, Reply, SendHorizontal, Smile, SquareCode, Strikethrough, Type as TypeIcon, X } from 'lucide-vue-next'
import type { PendingChatMessage } from '~/types/chat'
import ChatEmojiPicker from '~/components/chat/ChatEmojiPicker.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useChatDrafts } from '~/composables/useChatDrafts'
import { stripFormatting } from '~/utils/chatText'
import { useFileUpload } from '~/composables/useFileUpload'
import { getErrorMessage } from '~/utils/apiError'

const MAX_LENGTH = 4000
const MAX_FILES = 5
const MAX_BYTES = 25 * 1024 * 1024
const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'
// Circumference of the upload ring (r = 15)
const RING = 2 * Math.PI * 15

/** The message box: Enter sends, Shift+Enter starts a new line; files upload first and go with the message. */
const props = defineProps<{
  // Whose draft this box keeps
  conversationId?: number | null
  disabledReason?: string | null
  // The message this one will reply to
  replyTo?: PendingChatMessage | null
  // My message being edited: the box holds its text, and Enter saves instead of sending
  editing?: PendingChatMessage | null
}>()

const emit = defineEmits<{
  (e: 'send', body: string, attachmentIds: string[]): void
  (e: 'save-edit', body: string): void
  // ↑ in an empty box: edit my last message
  (e: 'typing' | 'cancel-reply' | 'cancel-edit' | 'edit-last'): void
}>()

interface PickedFile {
  key: string
  name: string
  id: string | null
  progress: number | null
  // A local thumbnail for pictures (an object URL, released when the file goes)
  previewUrl: string | null
}

const { t } = useT()
const toast = useAppToast()
const { upload } = useFileUpload()
const text = ref('')
const files = ref<PickedFile[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
const textarea = ref<HTMLTextAreaElement | null>(null)
const pickerOpen = ref(false)

const capsuleButton = 'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 disabled:cursor-not-allowed disabled:opacity-40 light:text-slate-500 light:hover:bg-slate-200/70 light:hover:text-slate-800'

const uploading = computed(() => files.value.some(file => file.progress !== null))
const hasContent = computed(() => Boolean(props.editing) || text.value.trim().length > 0 || files.value.length > 0)
const canSend = computed(() => {
  // An edit may clear the text only when the message has files to stand on
  if (props.editing) return text.value.trim().length > 0 || props.editing.attachments.length > 0
  return !uploading.value && (text.value.trim().length > 0 || files.value.some(file => file.id))
})

// Editing borrows the box: whatever was being written comes back afterwards
let textBeforeEdit = ''
watch(() => props.editing, (message, previous) => {
  if (message && !previous) textBeforeEdit = text.value
  if (message) {
    text.value = message.body ?? ''
  } else if (previous) {
    text.value = textBeforeEdit
    textBeforeEdit = ''
  }
  nextTick(() => {
    resize()
    const element = textarea.value
    if (message && element) element.setSelectionRange(element.value.length, element.value.length)
  })
})

function onInput() {
  resize()
  if (text.value.trim() && !props.editing) emit('typing')
}

function resize() {
  const element = textarea.value
  if (!element) return
  element.style.height = 'auto'
  element.style.height = `${Math.min(element.scrollHeight, 160)}px`
}

function onEscape() {
  if (pickerOpen.value) closePicker()
  else if (props.editing) emit('cancel-edit')
  else if (props.replyTo) emit('cancel-reply')
}

function onArrowUp(event: KeyboardEvent) {
  if (props.editing || text.value || files.value.length) return
  event.preventDefault()
  emit('edit-last')
}

function closePicker() {
  pickerOpen.value = false
  textarea.value?.focus()
}

/** Puts the emoji where the caret is, replacing any selected text. */
// ---- Formatting toolbar ----

const formatBarOpen = ref(false)
const formats = [
  { key: 'bold', label: 'Bold', hint: '**text**', icon: Bold, before: '**', after: '**', placeholder: 'bold' },
  { key: 'italic', label: 'Italic', hint: '_text_', icon: Italic, before: '_', after: '_', placeholder: 'italic' },
  { key: 'strike', label: 'Strikethrough', hint: '~~text~~', icon: Strikethrough, before: '~~', after: '~~', placeholder: 'text' },
  { key: 'code', label: 'Inline code', hint: '`code`', icon: Code, before: '`', after: '`', placeholder: 'code' },
  { key: 'block', label: 'Code block', hint: '```', icon: SquareCode, before: '```\n', after: '\n```', placeholder: 'code' },
]

/** Puts the marks around the selected text (or a placeholder to type over) and keeps it selected. */
function wrapSelection(before: string, after: string, placeholder: string) {
  const element = textarea.value
  const start = element?.selectionStart ?? text.value.length
  const end = element?.selectionEnd ?? start
  const selected = text.value.slice(start, end) || placeholder
  const next = text.value.slice(0, start) + before + selected + after + text.value.slice(end)
  if (next.length > MAX_LENGTH) return
  text.value = next
  nextTick(() => {
    if (!element) return
    element.focus()
    element.setSelectionRange(start + before.length, start + before.length + selected.length)
    resize()
  })
}

function insertEmoji(emoji: string) {
  const element = textarea.value
  const start = element?.selectionStart ?? text.value.length
  const end = element?.selectionEnd ?? start
  const next = text.value.slice(0, start) + emoji + text.value.slice(end)
  if (next.length > MAX_LENGTH) return
  text.value = next
  emit('typing')
  nextTick(() => {
    if (!element) return
    const caret = start + emoji.length
    element.focus()
    element.setSelectionRange(caret, caret)
    resize()
  })
}

const replyPreview = computed(() => {
  const target = props.replyTo
  if (!target) return ''
  if (target.deleted) return t('Message deleted')
  const text = target.body ? stripFormatting(target.body).trim() : ''
  if (text) return text.replace(/\s+/g, ' ')
  return target.attachments.length ? t('Sent a file') : ''
})

function pickFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const picked = Array.from(input.files ?? [])
  input.value = ''
  addFiles(picked)
}

// Screenshots pasted with Ctrl+V become attachments; pasted text behaves as usual
function onPaste(event: ClipboardEvent) {
  const pasted = Array.from(event.clipboardData?.files ?? [])
  if (!pasted.length) return
  event.preventDefault()
  addFiles(pasted)
}

/** Uploads files to send with the next message: from the picker, a drop on the thread or a paste. */
function addFiles(picked: File[]) {
  for (const file of picked) {
    if (files.value.length >= MAX_FILES) {
      toast.warning(t('Too many files'), t('Attach at most {count} files', { count: MAX_FILES }))
      break
    }
    if (!ACCEPT.split(',').includes(file.type)) {
      toast.warning(t('File not supported'), t('Send images (JPEG, PNG, WEBP) or PDF files'))
      continue
    }
    if (file.size > MAX_BYTES) {
      toast.warning(t('File too large'), t('Files can be at most 25 MB'))
      continue
    }
    const entry = reactive<PickedFile>({
      key: `${file.name}-${Date.now()}-${Math.random()}`,
      name: file.name,
      id: null,
      progress: 0,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    })
    files.value.push(entry)
    upload(file, 'CHAT_ATTACHMENT', (percent) => { entry.progress = percent })
      .then((stored) => {
        entry.id = stored.id
        entry.progress = null
      })
      .catch((err) => {
        removeFile(entry.key)
        toast.error(t('Upload failed'), getErrorMessage(err, t('The file could not be uploaded')))
      })
  }
}

function release(file: PickedFile) {
  if (file.previewUrl) URL.revokeObjectURL(file.previewUrl)
}

function removeFile(key: string) {
  files.value.filter(file => file.key === key).forEach(release)
  files.value = files.value.filter(file => file.key !== key)
}

// ---- Draft: unsent text survives switching conversations and reloads (useChatDrafts) ----

const drafts = useChatDrafts()
let draftTimer: ReturnType<typeof setTimeout> | null = null

function saveDraftNow() {
  if (draftTimer) clearTimeout(draftTimer)
  draftTimer = null
  if (props.conversationId && !props.editing) drafts.set(props.conversationId, text.value)
}

watch(text, () => {
  // The text of a message being edited isn't a draft
  if (!props.conversationId || props.editing) return
  if (draftTimer) clearTimeout(draftTimer)
  draftTimer = setTimeout(saveDraftNow, 400)
})

onMounted(() => {
  if (!props.conversationId || props.editing) return
  const saved = drafts.get(props.conversationId)
  if (saved && !text.value) {
    text.value = saved
    nextTick(resize)
  }
})

function submit() {
  if (!canSend.value) return
  if (props.editing) {
    emit('save-edit', text.value)
    return
  }
  emit('send', text.value, files.value.flatMap(file => file.id ? [file.id] : []))
  if (draftTimer) clearTimeout(draftTimer)
  draftTimer = null
  if (props.conversationId) drafts.clear(props.conversationId)
  files.value.forEach(release)
  text.value = ''
  files.value = []
  pickerOpen.value = false
  nextTick(resize)
}

onBeforeUnmount(() => {
  files.value.forEach(release)
  // Leaving mid-sentence keeps what was typed
  if (draftTimer) saveDraftNow()
})

defineExpose({ focus: () => textarea.value?.focus(), addFiles })
</script>
