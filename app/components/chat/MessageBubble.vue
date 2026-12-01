<template>
  <div v-if="message.kind === 'system'" class="my-3 flex justify-center px-6">
    <p class="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/8 bg-zinc-900/70 px-3 py-1 text-center text-[11px] text-white/50 backdrop-blur-sm light:border-slate-200 light:bg-white/90 light:text-slate-500">
      <Info :size="12" class="shrink-0 opacity-70" />
      <span class="min-w-0">{{ message.body }} · {{ time }}</span>
    </p>
  </div>

  <div
    v-else
    class="group relative flex items-end gap-2"
    :class="[message.mine ? 'flex-row-reverse' : '', fresh && (message.mine ? 'chat-rise' : 'chat-pop origin-bottom-left'), pulling && 'cursor-grabbing select-none']"
    style="touch-action: pan-y"
    @contextmenu="openMenuAt($event)"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="endPull(false)"
    @click.capture="swallowClickAfterPull"
    @dragstart.prevent
  >
    <!-- The reply icon the message is pulled away from: grows with the pull, fills in once it will reply -->
    <span
      v-if="pull > 0"
      class="absolute top-1/2 flex size-8 items-center justify-center rounded-full transition-colors duration-150"
      :class="[
        message.mine ? 'right-1' : 'left-1',
        pull >= PULL_TRIGGER ? 'bg-brand-500 text-white' : 'bg-white/10 text-white/60 light:bg-slate-200 light:text-slate-500',
      ]"
      :style="{ transform: `translateY(-50%) scale(${0.4 + 0.6 * Math.min(1, pull / PULL_TRIGGER)})`, opacity: Math.min(1, pull / (PULL_TRIGGER * 0.6)) }"
      aria-hidden="true"
    >
      <Reply :size="15" :class="message.mine && '-scale-x-100'" />
    </span>

    <!-- Others' avatar sits beside the last bubble of their run -->
    <div v-if="!message.mine" class="w-8 shrink-0" :class="reactions.length > 0 && 'mb-4'" :style="pullStyle">
      <ChatAvatar v-if="showAvatar" :person="message.sender" size="sm" />
    </div>

    <div class="flex max-w-[78%] min-w-0 flex-col" :class="message.mine ? 'items-end' : 'items-start'" :style="pullStyle">
      <!-- The marked answer to the message it quotes -->
      <span
        v-if="message.answer && !gone"
        class="mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-300 light:bg-emerald-50 light:text-emerald-700"
        :class="message.mine ? 'mr-2' : 'ml-2'"
      >
        <CircleCheck :size="11" /> {{ t('Answer') }}
      </span>
      <span v-if="!message.mine && showSender" class="mb-1 ml-3 flex items-center gap-1.5 text-[11px] font-semibold text-white/55 light:text-slate-500">
        {{ message.sender?.name ?? t('Deleted user') }}
        <span v-if="message.sender?.staff" class="rounded bg-brand-500/15 px-1 text-[10px] text-brand-300 light:bg-brand-50 light:text-brand-700">{{ t('Staff') }}</span>
      </span>

      <div class="flex max-w-full items-center gap-1" :class="message.mine ? 'flex-row-reverse' : ''">
        <!-- Nothing but one to three emoji: shown big, without a bubble -->
        <p
          v-if="bigEmoji"
          ref="bubbleRef"
          class="px-1 leading-tight select-text"
          :class="[
            bigEmoji === 1 ? 'text-5xl' : 'text-4xl',
            message.pending && 'opacity-70',
            message.failed && 'rounded-xl outline-2 outline-offset-2 outline-rose-500/70',
            highlighted && 'chat-highlight rounded-xl',
          ]"
          :title="fullTime"
        >
          {{ message.body?.trim() }}
        </p>

        <div v-else ref="bubbleRef" :class="bubbleClass" :title="fullTime">
          <p v-if="message.forwarded && !gone" class="mb-1 flex items-center gap-1 text-[11px] font-semibold italic" :class="message.mine ? 'text-white/75' : 'text-white/50 light:text-slate-500'">
            <Forward :size="12" class="shrink-0" />
            <span class="truncate">{{ message.forwardedFrom ? t('Forwarded from {name}', { name: message.forwardedFrom.name }) : t('Forwarded') }}</span>
          </p>
          <button
            v-if="message.replyTo && !gone"
            type="button"
            class="mb-1.5 block w-full cursor-pointer rounded-xl border-l-[3px] px-2.5 py-1.5 text-left text-xs transition-opacity hover:opacity-85"
            :class="message.mine ? 'border-white/70 bg-black/15 text-white' : 'border-brand-400 bg-brand-500/10 text-slate-200 light:bg-brand-50 light:text-slate-700'"
            :aria-label="t('Go to the message this replies to')"
            @click.stop="$emit('jump', message.replyTo.id)"
          >
            <span class="block font-semibold" :class="message.mine ? 'text-white' : 'text-brand-300 light:text-brand-700'">{{ message.replyTo.sender?.name ?? t('Deleted user') }}</span>
            <span class="line-clamp-2" :class="message.replyTo.unavailable && 'italic opacity-75'">{{ t(message.replyTo.preview) }}</span>
          </button>

          <p v-if="message.deleted">{{ t('Message deleted') }}</p>
          <p v-else-if="message.hidden">{{ t('This message was hidden by a moderator') }}</p>
          <template v-else>
            <!-- Text blocks with **bold**, _italic_, ~~strike~~, `code` and links; ``` blocks as code -->
            <div v-if="message.body" class="flex min-w-0 flex-col gap-1.5">
              <template v-for="(block, blockIndex) in blocks" :key="blockIndex">
                <ChatCodeBlock v-if="block.kind === 'code'" :code="block.code" :lang="block.lang" :dark="message.mine" />
                <p v-else class="break-words whitespace-pre-line [overflow-wrap:anywhere]"><template v-for="(token, index) in block.tokens" :key="index"><a v-if="token.href" :href="token.href" target="_blank" rel="noopener noreferrer nofollow" draggable="false" class="underline decoration-1 underline-offset-2" :class="[styleOf(token), message.mine ? 'decoration-white/60 hover:decoration-white' : 'text-brand-300 decoration-brand-300/50 hover:decoration-brand-300 light:text-brand-700 light:decoration-brand-700/40']">{{ token.value }}</a><code v-else-if="token.code" class="rounded-md px-1 py-px font-mono text-[0.9em]" :class="message.mine ? 'bg-black/25' : 'bg-white/10 text-rose-200 light:bg-slate-100 light:text-rose-700'">{{ token.value }}</code><span v-else-if="token.bold || token.italic || token.strike" :class="styleOf(token)">{{ token.value }}</span><template v-else><template v-for="(part, partIndex) in mentionParts(token.value)" :key="partIndex"><span v-if="part.mention" :class="mentionClass(part.mention)">{{ part.text }}</span><template v-else>{{ part.text }}</template></template></template></template></p>
              </template>
            </div>
            <!-- A course, lesson or learning path of this app, as a card -->
            <ChatLinkCard v-if="appLink" :link="appLink" :dark="message.mine" />

            <!-- Voice messages -->
            <ChatVoicePlayer
              v-for="clip in voiceClips"
              :key="clip.id"
              :src="clip.url!"
              :duration-ms="clip.durationMs"
              :dark="message.mine"
              :class="(message.body || message.replyTo) && 'mt-1.5'"
            />

            <!-- Pictures: one on its own, several in a grid; they open in the viewer -->
            <div v-if="images.length" :class="[mediaOnly ? '' : 'mt-1.5 overflow-hidden rounded-xl', gridClass]">
              <button
                v-for="(file, index) in shownImages"
                :key="file.id"
                type="button"
                class="group/img relative block cursor-zoom-in overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-inset"
                :class="cellClass(index)"
                :aria-label="t('Open image {name}', { name: file.fileName })"
                @click.stop="$emit('open-attachment', message, file.id)"
              >
                <img
                  :src="file.url ?? undefined"
                  :alt="file.fileName"
                  draggable="false"
                  loading="lazy"
                  class="transition-transform duration-300 group-hover/img:scale-[1.03] motion-reduce:transition-none"
                  :class="images.length === 1 ? 'block max-h-72 w-auto max-w-full object-cover' : 'size-full object-cover'"
                >
                <span v-if="index === 3 && images.length > 4" class="absolute inset-0 flex items-center justify-center bg-black/55 text-lg font-bold text-white">+{{ images.length - 4 }}</span>
              </button>
            </div>
            <!-- What the sender wrote about the pictures -->
            <div v-if="imageCaptions.length" class="mt-1.5 flex flex-col gap-0.5 text-[12.5px] leading-snug break-words opacity-90">
              <p v-for="(caption, index) in imageCaptions" :key="index">{{ caption }}</p>
            </div>

            <div v-if="otherFiles.length" class="flex flex-col gap-1.5" :class="(Boolean(message.body) || images.length > 0) && 'mt-1.5'">
              <!-- A file: opens (PDFs in the viewer), with its own download button -->
              <div
                v-for="file in otherFiles"
                :key="file.id"
                class="flex max-w-full min-w-52 items-center rounded-xl not-italic transition-colors"
                :class="message.mine ? 'bg-black/15 text-white' : 'bg-white/6 text-slate-100 light:bg-slate-100 light:text-slate-800'"
              >
                <button
                  type="button"
                  class="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors disabled:cursor-default"
                  :class="message.mine ? 'hover:bg-black/10' : 'hover:bg-white/5 light:hover:bg-slate-200/60'"
                  :disabled="!file.url"
                  :aria-label="t('Open {name}', { name: file.fileName })"
                  @click.stop="openFile(file)"
                >
                  <span class="flex h-10 w-8.5 shrink-0 items-center justify-center rounded-md text-[9px] font-extrabold tracking-wide text-white" :class="extensionOf(file) === 'PDF' ? 'bg-rose-500' : 'bg-slate-500'">{{ extensionOf(file) }}</span>
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-[12.5px] font-semibold">{{ file.fileName }}</span>
                    <span class="block text-[11px] opacity-65">{{ formatSize(file.size) }}</span>
                    <span v-if="file.caption" class="mt-0.5 block text-[12px] leading-snug break-words opacity-90">{{ file.caption }}</span>
                  </span>
                </button>
                <a
                  v-if="file.downloadUrl ?? file.url"
                  :href="file.downloadUrl ?? file.url ?? undefined"
                  :download="file.fileName"
                  draggable="false"
                  data-no-pull
                  class="mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors"
                  :class="message.mine ? 'hover:bg-black/20' : 'hover:bg-white/10 light:hover:bg-slate-200'"
                  :title="t('Download')"
                  :aria-label="t('Download {name}', { name: file.fileName })"
                  @click.stop
                >
                  <Download :size="15" class="opacity-80" />
                </a>
              </div>
            </div>
          </template>
        </div>

        <!-- Hover actions beside the bubble: the time, reply straight away, or the menu with everything else -->
        <div
          v-if="message.id > 0"
          data-no-pull
          class="flex shrink-0 items-center gap-0.5 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 max-sm:hidden"
          :class="[menuOpen ? 'opacity-100' : 'opacity-0', message.mine ? 'flex-row-reverse' : '']"
        >
          <button
            v-if="canReact"
            type="button"
            data-menu-trigger
            :class="[actionButton, menuOpen === 'react' && openButton]"
            :title="t('React')"
            :aria-label="t('React to this message')"
            aria-haspopup="menu"
            :aria-expanded="menuOpen === 'react'"
            @click="toggleMenu('react')"
          >
            <SmilePlus :size="15" />
          </button>
          <button v-if="live" type="button" :class="actionButton" :title="t('Reply')" :aria-label="t('Reply to this message')" @click="$emit('reply', message)">
            <Reply :size="15" />
          </button>
          <button
            type="button"
            data-menu-trigger
            :class="[actionButton, menuOpen === 'full' && openButton]"
            :title="t('More')"
            :aria-label="t('More actions for this message')"
            aria-haspopup="menu"
            :aria-expanded="menuOpen === 'full'"
            @click="toggleMenu('full')"
          >
            <MoreHorizontal :size="15" />
          </button>
          <span class="px-1 text-[10.5px] text-white/40 tabular-nums light:text-slate-400">{{ time }}</span>
        </div>
      </div>

      <!-- Reactions, tucked under the bubble's edge; pressing one adds or takes back that reaction -->
      <div v-if="reactions.length" data-no-pull class="relative z-1 -mt-2 flex flex-wrap gap-1 px-2" :class="message.mine ? 'justify-end' : 'justify-start'">
        <button
          v-for="reaction in reactions"
          :key="reaction.emoji"
          type="button"
          class="chat-reaction-pop inline-flex h-6 items-center gap-1 rounded-full border px-1.5 text-[11.5px] leading-none shadow-sm transition-colors"
          :class="[
            reaction.mine
              ? 'border-brand-400/60 bg-brand-900 text-brand-200 light:border-brand-300 light:bg-brand-50 light:text-brand-700'
              : 'border-white/10 bg-zinc-900 text-white/75 light:border-slate-200 light:bg-white light:text-slate-600',
            canReact ? 'cursor-pointer hover:border-brand-400/70' : 'cursor-default',
          ]"
          :title="reactionLabel(reaction)"
          :aria-label="reactionLabel(reaction)"
          :aria-pressed="reaction.mine"
          :aria-disabled="!canReact"
          @click="canReact && $emit('react', message, reaction.emoji)"
        >
          <span class="text-[13px]">{{ reaction.emoji }}</span>
          <span v-if="reaction.count > 1" class="font-semibold tabular-nums">{{ reaction.count }}</span>
        </button>
      </div>

      <!-- A question someone answered: jump to the answer -->
      <button
        v-if="message.answerId && !gone"
        type="button"
        data-no-pull
        class="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 light:border-emerald-200 light:bg-emerald-50 light:text-emerald-700"
        :aria-label="t('Answered: go to the answer')"
        @click="$emit('jump', message.answerId)"
      >
        <CircleCheck :size="12" /> {{ t('Answered') }}
      </button>

      <!-- Pinned and edited: quiet marks under the bubble -->
      <p v-if="(pinned || message.editedAt) && !gone" class="mt-0.5 flex items-center gap-1 px-2 text-[10.5px] text-white/35 light:text-slate-400">
        <template v-if="pinned">
          <Pin :size="10" class="rotate-45 text-brand-300 light:text-brand-600" />
          <span class="text-brand-300/80 light:text-brand-700">{{ t('Pinned') }}</span>
        </template>
        <span v-if="pinned && message.editedAt" aria-hidden="true">·</span>
        <span v-if="message.editedAt" :title="t('Edited {time}', { time: editedTime })">{{ t('Edited') }}</span>
      </p>

      <!-- Sending state, and the receipt on my newest direct message -->
      <div v-if="message.pending || message.failed || receipt" class="mt-1 flex min-h-3.5 items-center gap-1.5 px-1 text-[11px] text-white/40 light:text-slate-400">
        <template v-if="message.pending">
          <Clock :size="11" /> {{ t('Sending…') }}
        </template>
        <template v-else-if="message.failed">
          <span class="text-rose-400">{{ t('Not sent') }}</span>
          <button type="button" class="cursor-pointer font-semibold text-rose-300 hover:underline light:text-rose-600" @click="$emit('retry', message)">{{ t('Retry') }}</button>
          <button type="button" class="cursor-pointer hover:underline" @click="$emit('discard', message)">{{ t('Remove') }}</button>
        </template>
        <span v-else-if="receipt === 'Seen' && seenBy" class="inline-flex" :title="t('Seen')">
          <ChatAvatar :person="seenBy" size="xs" />
          <span class="sr-only">{{ t('Seen') }}</span>
        </span>
        <span v-else-if="receipt" class="inline-flex" :title="t(receipt)">
          <span
            class="flex size-3.5 items-center justify-center rounded-full"
            :class="receipt === 'Sent'
              ? 'border border-white/35 text-white/50 light:border-slate-400 light:text-slate-400'
              : receipt === 'Seen' ? 'bg-brand-500 text-white' : 'bg-white/35 text-zinc-900 light:bg-slate-400 light:text-white'"
          >
            <Check :size="9" :stroke-width="3.5" />
          </span>
          <span class="sr-only">{{ t(receipt) }}</span>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Check, CircleCheck, Clock, Download, Forward, Info, MoreHorizontal, Pin, Reply, SmilePlus } from 'lucide-vue-next'
import type { ChatAttachment, ChatMenuAnchor, ChatPerson, ChatReaction, ChatRunPosition, PendingChatMessage } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import { useAuthStore } from '~/composables/useAuth'
import ChatCodeBlock from '~/components/chat/ChatCodeBlock.vue'
import ChatLinkCard from '~/components/chat/ChatLinkCard.vue'
import ChatVoicePlayer from '~/components/chat/ChatVoicePlayer.vue'
import { appOrigins, parseAppLink } from '~/utils/chatLinks'
import { bigEmojiCount, formatMessage, type ChatInlineToken } from '~/utils/chatText'

// Pulling a message this far toward the middle replies; it stretches at most PULL_MAX.
// Holding a message this long opens its menu on touch screens.
const PULL_TRIGGER = 56
const PULL_MAX = 88
const LONG_PRESS_MS = 450

/** One message: text, files and its sending state. Its actions open from the ⋯ toggle, right-click or long-press. */
const props = withDefaults(defineProps<{
  message: PendingChatMessage
  // Where it sits in a run of messages from the same person
  position?: ChatRunPosition
  // The sender's name above the first bubble of a run (groups and course chats)
  showSender?: boolean
  // Others' avatar beside the last bubble of a run
  showAvatar?: boolean
  // 'Sent' | 'Delivered' | 'Seen' on my newest direct message
  receipt?: 'Sent' | 'Delivered' | 'Seen' | null
  // The person whose avatar marks "Seen"
  seenBy?: ChatPerson | null
  // Briefly marks the message a reply quote jumped to
  highlighted?: boolean
  // This message's menu is open: everything ('full') or just the reactions ('react')
  menuOpen?: 'full' | 'react' | null
  // Just arrived while the thread was open: animates in
  fresh?: boolean
  // The viewer may react (they can send in this conversation)
  canReact?: boolean
  // It's in the message box being edited
  beingEdited?: boolean
  // It's pinned at the top of the conversation
  pinned?: boolean
}>(), {
  position: 'single',
  showSender: true,
  showAvatar: true,
  receipt: null,
  seenBy: null,
  highlighted: false,
  menuOpen: null,
  fresh: false,
  canReact: false,
  beingEdited: false,
  pinned: false,
})

const emit = defineEmits<{
  (e: 'retry' | 'discard' | 'reply', message: PendingChatMessage): void
  (e: 'jump', messageId: number): void
  (e: 'menu', message: PendingChatMessage, anchor: ChatMenuAnchor | null, mode?: 'full' | 'react'): void
  (e: 'open-attachment', message: PendingChatMessage, attachmentId: number): void
  (e: 'react', message: PendingChatMessage, emoji: string): void
}>()

const { t } = useT()
const auth = useAuthStore()
const bubbleRef = ref<HTMLElement | null>(null)

const actionButton = 'flex size-7 cursor-pointer items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 light:text-slate-400 light:hover:bg-slate-200 light:hover:text-slate-800'

const openButton = 'bg-white/10 text-white light:bg-slate-200 light:text-slate-800'

const time = computed(() => new Date(props.message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
const fullTime = computed(() => new Date(props.message.createdAt).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))
const gone = computed(() => props.message.deleted || props.message.hidden)
const editedTime = computed(() => props.message.editedAt
  ? new Date(props.message.editedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  : '')
const live = computed(() => !gone.value && props.message.id > 0)

const reactions = computed(() => gone.value ? [] : props.message.reactions ?? [])

/** "You, Bo K. and 3 others reacted with 🎉" */
function reactionLabel(reaction: ChatReaction) {
  const names = reaction.people.map(person => person.id && person.id === auth.user?.userId ? t('You') : person.name)
  const others = reaction.count - names.length
  const who = others > 0 ? t('{names} and {count} others', { names: names.join(', '), count: others }) : names.join(', ')
  return t('{names} reacted with {emoji}', { names: who || String(reaction.count), emoji: reaction.emoji })
}

const blocks = computed(() => props.message.body ? formatMessage(props.message.body) : [])

// The first link to one of this app's course, lesson or learning-path pages
const config = useRuntimeConfig()
const appLink = computed(() => {
  if (gone.value) return null
  const origins = appOrigins(config.public.siteUrl as string | undefined)
  for (const block of blocks.value) {
    if (block.kind !== 'text') continue
    for (const token of block.tokens) {
      const link = token.href ? parseAppLink(token.href, origins) : null
      if (link) return link
    }
  }
  return null
})

// ---- @mentions: "@Name" of the people the message mentions stands out, more so when it's me ----

const mentionPattern = computed(() => {
  const names = [...new Set((props.message.mentions ?? []).map(person => person.name))]
    .sort((a, b) => b.length - a.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return names.length ? new RegExp(`@(${names.join('|')})`, 'g') : null
})

function mentionParts(value: string): { text: string, mention: 'me' | 'other' | null }[] {
  const pattern = mentionPattern.value
  if (!pattern) return [{ text: value, mention: null }]
  const myName = (props.message.mentions ?? []).find(person => person.id === auth.user?.userId)?.name
  const parts: { text: string, mention: 'me' | 'other' | null }[] = []
  let last = 0
  for (const match of value.matchAll(pattern)) {
    const start = match.index ?? 0
    if (start > last) parts.push({ text: value.slice(last, start), mention: null })
    parts.push({ text: match[0], mention: match[1] === myName ? 'me' : 'other' })
    last = start + match[0].length
  }
  if (last < value.length) parts.push({ text: value.slice(last), mention: null })
  return parts
}

function mentionClass(kind: 'me' | 'other') {
  if (props.message.mine) return kind === 'me' ? 'rounded bg-white/25 px-0.5 font-semibold' : 'font-semibold'
  return kind === 'me'
    ? 'rounded bg-amber-400/25 px-0.5 font-semibold text-amber-200 light:bg-amber-100 light:text-amber-800'
    : 'font-semibold text-brand-300 light:text-brand-700'
}

function styleOf(token: ChatInlineToken) {
  return [token.bold && 'font-bold', token.italic && 'italic', token.strike && 'line-through opacity-80']
}
const images = computed(() => gone.value ? [] : props.message.attachments.filter(file => file.url && isImage(file.contentType)))
const shownImages = computed(() => images.value.slice(0, 4))
const voiceClips = computed(() => gone.value ? [] : props.message.attachments.filter(file => file.url && file.contentType.startsWith('audio/')))
const otherFiles = computed(() => gone.value ? [] : props.message.attachments
  .filter(file => !(file.url && (isImage(file.contentType) || file.contentType.startsWith('audio/')))))
// Pictures alone fill the bubble edge to edge
const mediaOnly = computed(() => !gone.value && !props.message.body && !props.message.replyTo && images.value.length > 0
  && !otherFiles.value.length && !imageCaptions.value.length && !voiceClips.value.length && !props.message.forwarded)
const imageCaptions = computed(() => images.value.flatMap(file => file.caption ? [file.caption] : []))

/** A PDF opens in the viewer; any other file in a new tab. */
function openFile(file: ChatAttachment) {
  if (!file.url) return
  if (file.contentType === 'application/pdf') emit('open-attachment', props.message, file.id)
  else window.open(file.url, '_blank', 'noopener,noreferrer')
}
const bigEmoji = computed(() => !gone.value && !props.message.attachments.length && !props.message.replyTo ? bigEmojiCount(props.message.body) : 0)

/** Bubbles in a run join up: the corners where they meet, on the sender's side, are tucked in. */
const cornerClass = computed(() => {
  const mine = props.message.mine
  switch (props.position) {
    case 'first': return mine ? 'rounded-[20px] rounded-br-md' : 'rounded-[20px] rounded-bl-md'
    case 'middle': return mine ? 'rounded-[20px] rounded-r-md' : 'rounded-[20px] rounded-l-md'
    case 'last': return mine ? 'rounded-[20px] rounded-tr-md' : 'rounded-[20px] rounded-tl-md'
    default: return 'rounded-[20px]'
  }
})

const bubbleClass = computed(() => {
  const message = props.message
  const classes = [cornerClass.value, 'relative min-w-0 text-[13.5px] leading-relaxed select-text']
  if (gone.value) {
    classes.push('border border-dashed border-white/15 px-3.5 py-2 italic text-white/50 light:border-slate-300 light:text-slate-500')
  } else if (mediaOnly.value) {
    classes.push('overflow-hidden')
  } else if (message.mine) {
    classes.push('chat-bubble-mine px-3.5 py-2 text-white')
  } else {
    classes.push('border border-white/8 bg-white/8 px-3.5 py-2 text-slate-100 light:border-slate-200/90 light:bg-white light:text-slate-900 light:shadow-[0_1px_2px_rgba(11,31,23,0.06)]')
  }
  if (message.pending) classes.push('opacity-70')
  // An outline, not a ring: my bubble's own shadow would hide a ring
  if (message.failed) classes.push('outline-2 outline-offset-2 outline-rose-500/70')
  else if (props.beingEdited) classes.push('outline-2 outline-offset-2 outline-amber-400/80')
  if (props.highlighted) classes.push('chat-highlight')
  return classes
})

const gridClass = computed(() => {
  const count = images.value.length
  if (count === 2) return 'grid w-64 max-w-full grid-cols-2 gap-0.5'
  if (count === 3) return 'grid h-56 w-64 max-w-full grid-cols-2 grid-rows-2 gap-0.5'
  if (count >= 4) return 'grid w-64 max-w-full grid-cols-2 gap-0.5'
  return ''
})

function cellClass(index: number) {
  const count = images.value.length
  if (count === 2 || count >= 4) return 'aspect-square'
  if (count === 3) return index === 0 ? 'row-span-2' : ''
  return ''
}

function anchorFrom(rect: DOMRect): ChatMenuAnchor {
  return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, alignEnd: props.message.mine }
}

function toggleMenu(mode: 'full' | 'react') {
  if (props.menuOpen === mode) {
    emit('menu', props.message, null)
  } else if (bubbleRef.value) {
    emit('menu', props.message, anchorFrom(bubbleRef.value.getBoundingClientRect()), mode)
  }
}

/** Right-click opens the message menu, except on links and selected text, which keep the browser's own menu. */
function openMenuAt(event: MouseEvent) {
  if (props.message.id <= 0 || !bubbleRef.value) return
  const target = event.target as HTMLElement
  if (target.closest('a') || window.getSelection()?.toString()) return
  event.preventDefault()
  emit('menu', props.message, anchorFrom(bubbleRef.value.getBoundingClientRect()))
}

// ---- Pull to reply (mouse, touch and pen), and hold to open the menu on touch screens ----
//
// Like Messenger: others' messages pull to the right, my own to the left, always toward the middle of the chat.
// Past PULL_TRIGGER the reply icon fills in; letting go there replies, anywhere else snaps the message back.

const pull = ref(0)
const pulling = ref(false)
let pointerId: number | null = null
let pointerType = ''
let startX = 0
let startY = 0
let crossed = false
let pulledRecently = false
let pressTimer: ReturnType<typeof setTimeout> | null = null

// Others' messages move right (+1), mine move left (-1)
const direction = computed(() => props.message.mine ? -1 : 1)

// Moves with `left`, not transform: a transform would detach my bubble's gradient from the screen while pulling
const pullStyle = computed(() => pull.value
  ? { position: 'relative' as const, left: `${pull.value * direction.value}px`, transition: 'none' }
  : { position: 'relative' as const, left: '0px', transition: 'left 220ms cubic-bezier(0.16, 1, 0.3, 1)' })

/** Follows the pointer one-to-one up to the trigger, then with resistance, like a rubber band. */
function resisted(distance: number) {
  if (distance <= PULL_TRIGGER) return distance
  return Math.min(PULL_MAX, PULL_TRIGGER + (distance - PULL_TRIGGER) * 0.35)
}

function onPointerDown(event: PointerEvent) {
  if (props.message.id <= 0 || event.button !== 0 || pointerId !== null) return
  if ((event.target as HTMLElement).closest('[data-no-pull]')) return
  pointerId = event.pointerId
  pointerType = event.pointerType
  startX = event.clientX
  startY = event.clientY
  crossed = false
  if (pointerType === 'touch') {
    pressTimer = setTimeout(() => {
      pressTimer = null
      if (pulling.value) return
      pointerId = null
      if (bubbleRef.value) emit('menu', props.message, anchorFrom(bubbleRef.value.getBoundingClientRect()))
    }, LONG_PRESS_MS)
  }
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerId !== pointerId) return
  const dx = (event.clientX - startX) * direction.value
  const dy = event.clientY - startY
  if (Math.abs(dx) > 6 || Math.abs(dy) > 6) clearPress()
  if (!pulling.value) {
    // Up and down is scrolling; a drag the other way is left alone (text selection still works)
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
      pointerId = null
      return
    }
    if (dx < 10 || Math.abs(dx) < Math.abs(dy) || !live.value) return
    pulling.value = true
    window.getSelection()?.removeAllRanges()
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
  }
  pull.value = resisted(Math.max(0, dx))
  if (!crossed && pull.value >= PULL_TRIGGER) {
    crossed = true
    // A small tap on phones that support it, at the moment the reply would happen
    if (pointerType === 'touch') navigator.vibrate?.(8)
  } else if (crossed && pull.value < PULL_TRIGGER) {
    crossed = false
  }
}

function onPointerUp(event: PointerEvent) {
  if (event.pointerId !== pointerId) return
  endPull(pull.value >= PULL_TRIGGER)
}

function endPull(reply: boolean) {
  clearPress()
  if (pulling.value) {
    pulledRecently = true
    setTimeout(() => { pulledRecently = false }, 0)
  }
  if (reply && live.value) emit('reply', props.message)
  pointerId = null
  pulling.value = false
  pull.value = 0
}

// The click that ends a pull shouldn't also open a link, an image or the quoted message
function swallowClickAfterPull(event: MouseEvent) {
  if (!pulledRecently) return
  event.preventDefault()
  event.stopPropagation()
}

function clearPress() {
  if (pressTimer) clearTimeout(pressTimer)
  pressTimer = null
}

onBeforeUnmount(clearPress)

function isImage(contentType: string) {
  return contentType.startsWith('image/')
}

function extensionOf(file: ChatAttachment) {
  if (file.contentType === 'application/pdf') return 'PDF'
  const fromName = file.fileName.includes('.') ? file.fileName.split('.').pop() : ''
  return (fromName || file.contentType.split('/').pop() || 'FILE').slice(0, 4).toUpperCase()
}

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
</script>
