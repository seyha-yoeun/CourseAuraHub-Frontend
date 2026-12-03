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

      <!-- Files going with the next message: pictures as thumbnails, with an upload ring while they upload; a click
           on one adds a caption to it -->
      <div v-if="files.length" class="mb-2 flex items-start gap-2">
        <ul class="flex min-w-0 flex-1 gap-2 overflow-x-auto pt-1 pb-1">
          <li
            v-for="file in files"
            :key="file.key"
            class="relative size-16 shrink-0 overflow-hidden rounded-xl border bg-white/5 transition-shadow light:bg-slate-50"
            :class="captioning === file.key ? 'border-brand-400 ring-2 ring-brand-400/50' : 'border-white/10 light:border-slate-200'"
            :title="file.caption || file.name"
          >
            <img v-if="file.previewUrl" :src="file.previewUrl" :alt="file.name" class="size-full object-cover">
            <div v-else class="flex size-full flex-col items-center justify-center gap-1 bg-rose-500/12 text-rose-300 light:bg-rose-50 light:text-rose-600">
              <FileText :size="18" />
              <span class="max-w-full truncate px-1.5 text-[9.5px] font-semibold">{{ file.name }}</span>
            </div>
            <div v-if="file.progress !== null && file.checking" class="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55 text-white" role="status" :aria-label="t('Checking {name}', { name: file.name })">
              <Loader2 :size="16" class="animate-spin" />
              <span class="text-[9.5px] font-semibold">{{ t('Checking…') }}</span>
            </div>
            <div v-else-if="file.progress !== null" class="absolute inset-0 flex items-center justify-center bg-black/45" role="progressbar" :aria-label="t('Uploading {name}', { name: file.name })" :aria-valuenow="file.progress" aria-valuemin="0" aria-valuemax="100">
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
              class="absolute inset-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-inset"
              :aria-label="t('Add a caption to {name}', { name: file.name })"
              :aria-pressed="captioning === file.key"
              @click="toggleCaption(file.key)"
            />
            <span v-if="file.caption.trim()" class="pointer-events-none absolute bottom-1 left-1 flex size-4.5 items-center justify-center rounded-full bg-brand-500 text-white" aria-hidden="true">
              <MessageSquareText :size="10" />
            </span>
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
        <!-- Pictures are made smaller to send; HD sends them as they are -->
        <button
          v-if="canShrink"
          type="button"
          class="mt-1 shrink-0 cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-extrabold tracking-wide transition-colors"
          :class="hd ? 'border-brand-400 bg-brand-500 text-white' : 'border-white/15 text-white/55 hover:bg-white/8 hover:text-white light:border-slate-300 light:text-slate-500 light:hover:bg-slate-100 light:hover:text-slate-800'"
          :aria-pressed="hd"
          :title="hd ? t('Pictures go at full quality') : t('Pictures are made smaller to send faster. Turn on HD to send them as they are.')"
          @click="hd = !hd"
        >
          HD
        </button>
      </div>
      <div v-if="captionFile" class="mb-2 flex items-center gap-2">
        <MessageSquareText :size="15" class="shrink-0 text-white/40 light:text-slate-400" aria-hidden="true" />
        <input
          ref="captionInput"
          v-model="captionFile.caption"
          type="text"
          :maxlength="MAX_CAPTION"
          :placeholder="t('Add a caption for {name}', { name: captionFile.name })"
          :aria-label="t('Caption for {name}', { name: captionFile.name })"
          class="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-[13px] text-slate-100 placeholder:text-white/35 focus:border-brand-400/60 focus:outline-none light:border-slate-200 light:bg-white light:text-slate-900 light:placeholder:text-slate-400"
          @keydown.enter.prevent="closeCaption"
          @keydown.esc.stop.prevent="closeCaption"
        >
        <button type="button" class="cursor-pointer rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white light:text-slate-500 light:hover:bg-slate-200" :aria-label="t('Done')" @click="closeCaption">
          <Check :size="14" />
        </button>
      </div>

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
          <!-- Recording a voice message: the time, how loud it is, and cancel or send -->
          <div
            v-if="recording || voiceBusy"
            class="absolute inset-0 z-20 flex items-center gap-2 rounded-[inherit] bg-zinc-900 px-1.5 text-slate-100 light:bg-white light:text-slate-800"
            role="status"
            :aria-label="t('Recording a voice message')"
          >
            <button type="button" :class="capsuleButton" :disabled="voiceBusy" :title="t('Cancel recording')" :aria-label="t('Cancel recording')" @click="finishRecording(false)">
              <Trash2 :size="17" />
            </button>
            <span class="size-2.5 shrink-0 rounded-full bg-rose-500" :class="recording && 'animate-pulse'" aria-hidden="true" />
            <span class="text-[13px] font-semibold tabular-nums">{{ clock(recordSeconds) }}</span>
            <span class="flex h-6 min-w-0 flex-1 items-center gap-[2px] overflow-hidden" aria-hidden="true">
              <span v-for="(bar, index) in levels" :key="index" class="w-[3px] flex-1 rounded-full bg-rose-400/80" :style="{ height: `${Math.max(10, bar * 100)}%` }" />
            </span>
            <span class="hidden text-[11px] text-white/40 tabular-nums sm:inline light:text-slate-400">{{ clock(MAX_VOICE_SECONDS) }}</span>
            <button
              type="button"
              class="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-500 text-white transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
              :disabled="voiceBusy"
              :title="t('Send voice message')"
              :aria-label="t('Send voice message')"
              @click="finishRecording(true)"
            >
              <Loader2 v-if="voiceBusy" :size="16" class="animate-spin" /><SendHorizontal v-else :size="16" />
            </button>
          </div>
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

          <button
            v-if="canRecord && !editing"
            type="button"
            :class="capsuleButton"
            :disabled="Boolean(disabledReason)"
            :title="t('Record a voice message')"
            :aria-label="t('Record a voice message')"
            @click="startRecording"
          >
            <Mic :size="18" />
          </button>

          <Transition
            enter-active-class="transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none"
            leave-active-class="transition-[opacity,transform] duration-100 ease-in motion-reduce:transition-none"
            enter-from-class="opacity-0 translate-y-1 scale-95"
            leave-to-class="opacity-0 translate-y-1 scale-95"
          >
            <ChatEmojiPicker v-if="pickerOpen" class="absolute bottom-full left-0 z-30 mb-2 origin-bottom-left" @pick="insertEmoji" @close="closePicker" />
          </Transition>

          <!-- @mention suggestions: arrows move, Enter or Tab picks, Esc closes -->
          <ul
            v-if="mentionOpen"
            :id="mentionListId"
            role="listbox"
            :aria-label="t('Mention someone')"
            class="absolute bottom-full left-0 z-30 mb-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/98 p-1 shadow-[0_18px_40px_-8px_rgba(0,0,0,0.7)] backdrop-blur-xl light:border-slate-200 light:bg-white light:shadow-[0_18px_40px_-8px_rgba(15,23,42,0.2)]"
          >
            <li
              v-for="(person, index) in suggestions"
              :id="`${mentionListId}-${index}`"
              :key="person.id ?? person.name"
              role="option"
              :aria-selected="index === activeSuggestion"
              class="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px]"
              :class="index === activeSuggestion ? 'bg-brand-500/20 text-white light:bg-brand-50 light:text-slate-900' : 'text-slate-200 hover:bg-white/6 light:text-slate-700 light:hover:bg-slate-100'"
              @mousedown.prevent="pickMention(person)"
              @mouseenter="activeSuggestion = index"
            >
              <ChatAvatar :person="person" size="sm" />
              <span class="min-w-0 flex-1 truncate font-medium">{{ person.name }}</span>
              <span v-if="person.staff" class="rounded bg-brand-500/15 px-1 text-[10px] font-semibold text-brand-300 light:bg-brand-50 light:text-brand-700">{{ t('Staff') }}</span>
            </li>
          </ul>

          <textarea
            ref="textarea"
            v-model="text"
            rows="1"
            :maxlength="MAX_LENGTH"
            :placeholder="t('Write a message…')"
            :aria-label="t('Message')"
            class="max-h-40 min-h-9 min-w-0 flex-1 resize-none bg-transparent px-1.5 py-2 text-[13.5px] leading-snug text-slate-100 outline-none placeholder:text-white/30 light:text-slate-900 light:placeholder:text-slate-400"
            :aria-controls="mentionOpen ? mentionListId : undefined"
            :aria-activedescendant="mentionOpen ? `${mentionListId}-${activeSuggestion}` : undefined"
            @keydown="onKeydown"
            @keyup="onCaretMove"
            @click="onCaretMove"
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
            @click="$emit('send', '👍', [], [])"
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
import { Bold, Check, Code, FileText, Italic, Loader2, Lock, MessageSquareText, Mic, Paperclip, Pencil, Reply, SendHorizontal, Smile, SquareCode, Strikethrough, Trash2, Type as TypeIcon, X } from 'lucide-vue-next'
import type { ChatOutgoingFile, ChatPerson, PendingChatMessage } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import { useAuthStore } from '~/composables/useAuth'
import { useChatApi } from '~/composables/useChatApi'
import ChatEmojiPicker from '~/components/chat/ChatEmojiPicker.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useChatDrafts } from '~/composables/useChatDrafts'
import { stripFormatting } from '~/utils/chatText'
import { describeUploadError, useFileUpload } from '~/composables/useFileUpload'
import { compressImage } from '~/utils/imageCompress'

const MAX_LENGTH = 4000
const MAX_FILES = 5
const MAX_BYTES = 25 * 1024 * 1024
const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'
const MAX_CAPTION = 300
const MAX_VOICE_SECONDS = 300
// Recorder formats, best first; Safari only has MP4
const VOICE_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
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
  // Where @mentions come from: a group's members or a course's people; null where nobody can be mentioned
  mentionContext?: { conversationId: number, type: 'group' | 'course', courseSlug: string | null } | null
}>()

const emit = defineEmits<{
  (e: 'send', body: string, files: ChatOutgoingFile[], mentions: ChatPerson[]): void
  (e: 'save-edit', body: string, mentions: ChatPerson[]): void
  // ↑ in an empty box: edit my last message
  (e: 'typing' | 'cancel-reply' | 'cancel-edit' | 'edit-last'): void
}>()

interface PickedFile {
  key: string
  name: string
  // The uploaded file's id, once it's up
  id: string | null
  progress: number | null
  // A local thumbnail for pictures (an object URL, released when the file goes)
  previewUrl: string | null
  caption: string
  // What was picked, and its smaller copy (the same file when it can't be made smaller); null while it's made
  source: File
  small: File | null
  // The file the current upload sends, and a counter that lets an upload overtaken by an HD switch be ignored
  sending: File | null
  attempt: number
  // Uploaded, and the server is checking it (virus scan)
  checking: boolean
}

const { t } = useT()
const toast = useAppToast()
const { upload } = useFileUpload()
const text = ref('')
const files = ref<PickedFile[]>([])
// Send pictures as picked instead of smaller
const hd = ref(false)
// The file whose caption is being written
const captioning = ref<string | null>(null)
const captionInput = ref<HTMLInputElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const textarea = ref<HTMLTextAreaElement | null>(null)
const pickerOpen = ref(false)

const capsuleButton = 'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 disabled:cursor-not-allowed disabled:opacity-40 light:text-slate-500 light:hover:bg-slate-200/70 light:hover:text-slate-800'

const uploading = computed(() => files.value.some(file => file.progress !== null))
const captionFile = computed(() => files.value.find(file => file.key === captioning.value) ?? null)
// HD only matters when a picture was actually made smaller
const canShrink = computed(() => files.value.some(file => file.small && file.small !== file.source))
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
  // An edit starts from the people the message already mentions
  if (message) picked.value = [...(message.mentions ?? [])]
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
  updateMention()
  if (text.value.trim() && !props.editing) emit('typing')
}

/** Enter sends (Shift+Enter is a new line); with @ suggestions open, the keys drive the list first. */
function onKeydown(event: KeyboardEvent) {
  if (mentionOpen.value) {
    const count = suggestions.value.length
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      activeSuggestion.value = (activeSuggestion.value + (event.key === 'ArrowDown' ? 1 : -1) + count) % count
      return
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault()
      pickMention(suggestions.value[activeSuggestion.value]!)
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      mentionQuery.value = null
      return
    }
  }
  if (event.key === 'Escape') onEscape()
  else if (event.key === 'ArrowUp') onArrowUp(event)
  // Not while an input method (Khmer, for one) is still composing a character
  else if (event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey && !event.isComposing) {
    event.preventDefault()
    submit()
  }
}

function onCaretMove(event?: Event) {
  if (event instanceof KeyboardEvent && ['ArrowUp', 'ArrowDown', 'Enter', 'Tab', 'Escape'].includes(event.key)) return
  updateMention()
}

// ---- @mentions: typing @ in a group or course chat suggests people; picking one inserts "@Name " ----

const api = useChatApi()
const auth = useAuthStore()
const mentionListId = `chat-mentions-${useId()}`
const mentionQuery = ref<string | null>(null)
const suggestions = ref<ChatPerson[]>([])
const activeSuggestion = ref(0)
// People picked from the list, kept while their "@Name" is still in the text
const picked = ref<ChatPerson[]>([])
let mentionStart = 0
let membersCache: { conversationId: number, people: ChatPerson[] } | null = null
let suggestTimer: ReturnType<typeof setTimeout> | null = null
let suggestId = 0

const mentionOpen = computed(() => mentionQuery.value !== null && suggestions.value.length > 0)

/** Looks back from the caret for "@something" that starts a word. */
function updateMention() {
  const element = textarea.value
  if (!props.mentionContext || !element) {
    mentionQuery.value = null
    return
  }
  const caret = element.selectionStart ?? text.value.length
  const match = text.value.slice(0, caret).match(/(?:^|\s)@([^\s@]{0,30})$/u)
  if (!match) {
    mentionQuery.value = null
    return
  }
  mentionStart = caret - match[1]!.length - 1
  mentionQuery.value = match[1]!
}

watch(mentionQuery, (query) => {
  if (suggestTimer) clearTimeout(suggestTimer)
  if (query === null) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(() => loadSuggestions(query), 150)
})

async function loadSuggestions(query: string) {
  const context = props.mentionContext
  if (!context) return
  const current = ++suggestId
  const me = auth.user?.userId
  const needle = query.toLowerCase()
  try {
    let people: ChatPerson[]
    if (context.type === 'group') {
      if (membersCache?.conversationId !== context.conversationId) {
        const members = await api.groupMembers(context.conversationId)
        membersCache = { conversationId: context.conversationId, people: members.map(member => member.user) }
      }
      people = membersCache.people.filter(person => person.name.toLowerCase().includes(needle))
    } else {
      people = context.courseSlug ? (await api.courseMembers(context.courseSlug, query || undefined, null, 8)).items : []
    }
    if (current !== suggestId) return
    suggestions.value = people.filter(person => person.id && person.id !== me).slice(0, 6)
    activeSuggestion.value = 0
  } catch {
    if (current === suggestId) suggestions.value = []
  }
}

function pickMention(person: ChatPerson) {
  const element = textarea.value
  const caret = element?.selectionStart ?? text.value.length
  const insert = `@${person.name} `
  text.value = text.value.slice(0, mentionStart) + insert + text.value.slice(caret)
  picked.value = [...picked.value.filter(item => item.id !== person.id), person]
  mentionQuery.value = null
  nextTick(() => {
    if (!element) return
    const at = mentionStart + insert.length
    element.focus()
    element.setSelectionRange(at, at)
    resize()
  })
}

/** Picked people whose "@Name" is still in the text: the ones the message mentions. */
function currentMentions() {
  return picked.value.filter(person => text.value.includes(`@${person.name}`))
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
      caption: '',
      source: file,
      small: null,
      sending: null,
      attempt: 0,
      checking: false,
    })
    files.value.push(entry)
    prepare(entry)
  }
}

/** Makes the smaller copy of a picture, then uploads whichever the HD switch says. */
async function prepare(entry: PickedFile) {
  entry.small = entry.source.type.startsWith('image/') ? await compressImage(entry.source).catch(() => entry.source) : entry.source
  sendUp(entry)
}

/** Uploads the file the HD switch picks for this entry, unless that one is already up (or going up). */
function sendUp(entry: PickedFile) {
  if (!entry.small) return
  const file = hd.value ? entry.source : entry.small
  if (entry.sending === file) return
  const attempt = ++entry.attempt
  entry.sending = file
  entry.id = null
  entry.progress = 0
  entry.checking = false
  upload(file, 'CHAT_ATTACHMENT', (percent) => { if (entry.attempt === attempt) entry.progress = percent },
    (stage) => { if (entry.attempt === attempt) entry.checking = stage === 'checking' })
    .then((stored) => {
      if (entry.attempt !== attempt) return
      entry.id = stored.id
      entry.progress = null
      entry.checking = false
    })
    .catch((err) => {
      if (entry.attempt !== attempt) return
      removeFile(entry.key)
      const failure = describeUploadError(err, t)
      toast.error(failure.title, failure.message)
    })
}

// Switching HD sends the pictures again in the other size (the copy already up is never sent, and is cleaned up)
watch(hd, () => files.value.forEach(sendUp))

function toggleCaption(key: string) {
  captioning.value = captioning.value === key ? null : key
  if (captioning.value) nextTick(() => captionInput.value?.focus())
}

function closeCaption() {
  captioning.value = null
  nextTick(() => textarea.value?.focus())
}

function release(file: PickedFile) {
  if (file.previewUrl) URL.revokeObjectURL(file.previewUrl)
}

function removeFile(key: string) {
  if (captioning.value === key) captioning.value = null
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
    emit('save-edit', text.value, currentMentions())
    return
  }
  emit('send', text.value, files.value.flatMap(file => file.id
    ? [{ fileId: file.id, caption: file.caption.trim().slice(0, MAX_CAPTION) || null }]
    : []), currentMentions())
  captioning.value = null
  picked.value = []
  mentionQuery.value = null
  if (draftTimer) clearTimeout(draftTimer)
  draftTimer = null
  if (props.conversationId) drafts.clear(props.conversationId)
  files.value.forEach(release)
  text.value = ''
  files.value = []
  pickerOpen.value = false
  nextTick(resize)
}

// Voice messages
interface Recording {
  media: MediaRecorder
  stream: MediaStream
  chunks: Blob[]
  startedAt: number
  context: AudioContext | null
  frame: number
  timer: ReturnType<typeof setInterval>
}

const canRecord = import.meta.client && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)
const recording = ref(false)
const voiceBusy = ref(false)
const recordSeconds = ref(0)
// The last few loudness readings, scrolling left
const levels = ref<number[]>(Array.from({ length: 28 }, () => 0))
let session: Recording | null = null

function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

async function startRecording() {
  if (session || voiceBusy.value) return
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    toast.error(t('Microphone not available'), t('Allow the microphone for this site in your browser settings to record a voice message.'))
    return
  }
  const mimeType = VOICE_TYPES.find(type => MediaRecorder.isTypeSupported(type))
  const media = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
  const chunks: Blob[] = []
  media.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
  media.start(250)

  // A live loudness meter
  let context: AudioContext | null = null
  let frame = 0
  try {
    context = new AudioContext()
    const analyser = context.createAnalyser()
    analyser.fftSize = 512
    context.createMediaStreamSource(stream).connect(analyser)
    const samples = new Uint8Array(analyser.fftSize)
    let last = 0
    const tick = (now: number) => {
      if (now - last > 90) {
        last = now
        analyser.getByteTimeDomainData(samples)
        let sum = 0
        for (const sample of samples) sum += ((sample - 128) / 128) ** 2
        levels.value = [...levels.value.slice(1), Math.min(1, Math.sqrt(sum / samples.length) * 4)]
      }
      frame = requestAnimationFrame(tick)
      if (session) session.frame = frame
    }
    frame = requestAnimationFrame(tick)
  } catch {
    context = null
  }

  const startedAt = Date.now()
  recordSeconds.value = 0
  const timer = setInterval(() => {
    recordSeconds.value = (Date.now() - startedAt) / 1000
    // Stops and sends at the limit
    if (recordSeconds.value >= MAX_VOICE_SECONDS) finishRecording(true)
  }, 200)
  session = { media, stream, chunks, startedAt, context, frame, timer }
  recording.value = true
}

/** Stops recording, then sends the clip or throws it away. */
async function finishRecording(send: boolean) {
  const current = session
  if (!current) return
  session = null
  recording.value = false
  clearInterval(current.timer)
  cancelAnimationFrame(current.frame)
  current.context?.close().catch(() => {})
  const durationMs = Math.min(MAX_VOICE_SECONDS * 1000, Date.now() - current.startedAt)
  await new Promise<void>((resolve) => {
    if (current.media.state === 'inactive') return resolve()
    current.media.onstop = () => resolve()
    current.media.stop()
  })
  current.stream.getTracks().forEach(track => track.stop())
  levels.value = levels.value.map(() => 0)
  if (!send) return
  if (durationMs < 800 || !current.chunks.length) {
    toast.warning(t('Too short'), t('Keep recording a little longer.'))
    return
  }
  // The server checks the plain type, without the codec
  const type = (current.media.mimeType || 'audio/webm').split(';')[0]!.trim()
  const extension = type === 'audio/mp4' ? 'm4a' : type === 'audio/ogg' ? 'ogg' : 'webm'
  const file = new File(current.chunks, `voice-message.${extension}`, { type })
  voiceBusy.value = true
  try {
    const stored = await upload(file, 'CHAT_ATTACHMENT', () => {})
    emit('send', '', [{ fileId: stored.id, durationMs }], [])
  } catch (err) {
    const failure = describeUploadError(err, t, t('The recording could not be uploaded'))
    toast.error(failure.kind === 'failed' ? t('Voice message not sent') : failure.title, failure.message)
  } finally {
    voiceBusy.value = false
  }
}

onBeforeUnmount(() => {
  if (session) finishRecording(false)
  files.value.forEach(release)
  if (suggestTimer) clearTimeout(suggestTimer)
  // Leaving mid-sentence keeps what was typed
  if (draftTimer) saveDraftNow()
})

defineExpose({ focus: () => textarea.value?.focus(), addFiles })
</script>
