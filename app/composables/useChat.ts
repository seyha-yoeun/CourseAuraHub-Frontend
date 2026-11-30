import { Client, type IMessage } from '@stomp/stompjs'
import type { Ref } from 'vue'
import type {
  ChatConversation,
  ChatEvent,
  ChatInvite,
  ChatMessage,
  ChatOutgoingFile,
  ChatPerson,
  ChatReaction,
  PendingChatMessage,
} from '~/types/chat'
import { useAppToast } from '~/composables/useAppToast'
import { useAuthStore } from '~/composables/useAuth'
import { useChatDrafts } from '~/composables/useChatDrafts'
import { stripFormatting } from '~/utils/chatText'
import { useChatApi } from '~/composables/useChatApi'

const PAGE_SIZE = 30
// History shown above the first unread message when a thread opens there
const CONTEXT_SIZE = 15
// Most messages one thread keeps in memory and on screen; the far end is dropped beyond this
const MAX_WINDOW = 200
// Threads whose messages stay cached for an instant reopen
const MAX_CACHED_THREADS = 12
const TYPING_SHOWN_MS = 5_000
const TYPING_SENT_EVERY_MS = 3_000
const READ_DEBOUNCE_MS = 500
const RECONNECT_DELAY_MS = 5_000
const HEARTBEAT_MS = 10_000
const ACK_TIMEOUT_MS = 15_000

export interface TypingPerson {
  id: string | null
  name: string
  until: number
}

// One live connection per tab, however many components use this composable
let client: Client | null = null
let backendBase = ''
const readTimers = new Map<number, ReturnType<typeof setTimeout>>()
let typingSentAt: Record<number, number> = {}
let typingTimers: Record<string, ReturnType<typeof setTimeout>> = {}
// Most recently opened threads first, for the message cache
let threadOrder: number[] = []
let loadingMoreConversations = false

function socketUrl(path: string, ticket: string) {
  return `${backendBase.replace(/^http/, 'ws')}${path}?ticket=${encodeURIComponent(ticket)}`
}

/** A v4 UUID; crypto.randomUUID only exists on secure origins (https, localhost). */
export function newClientId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** Pinned conversations first, then the most recent activity. */
function byActivity(a: ChatConversation, b: ChatConversation) {
  return Number(b.pinned) - Number(a.pinned) || b.lastActivityAt.localeCompare(a.lastActivityAt) || b.id - a.id
}

/** The reactions with mine moved to `emoji` (or taken off when null), as the server will count them. */
function withMyReaction(reactions: ChatReaction[], emoji: string | null, me: ChatPerson | null): ChatReaction[] {
  const others = reactions
    .map(reaction => reaction.mine
      ? { ...reaction, count: reaction.count - 1, mine: false, people: reaction.people.filter(person => !me?.id || person.id !== me.id) }
      : reaction)
    .filter(reaction => reaction.count > 0)
  if (!emoji) return others
  const existing = others.find(reaction => reaction.emoji === emoji)
  if (!existing) return [...others, { emoji, count: 1, mine: true, people: me ? [me] : [] }]
  return others.map(reaction => reaction === existing
    ? { ...reaction, count: reaction.count + 1, mine: true, people: me ? [me, ...reaction.people].slice(0, 3) : reaction.people }
    : reaction)
}

export function previewOf(message: ChatMessage) {
  if (message.deleted) return 'Message deleted'
  if (message.hidden) return 'Message hidden'
  // Without **, ``` and the other formatting marks
  const text = message.body ? stripFormatting(message.body).trim() : ''
  if (text) return text.replace(/\s+/g, ' ').slice(0, 120)
  const [first] = message.attachments
  if (message.attachments.length === 1 && first?.contentType.startsWith('audio/')) return 'Voice message'
  return message.attachments.length > 1 ? `Sent ${message.attachments.length} files` : 'Sent a file'
}

/**
 * Chat for the signed-in user. Conversations and history come from REST, which is the source of truth; the
 * WebSocket only adds live events, and every (re)connect reloads from REST so nothing is lost while it was down.
 */
export function useChat() {
  const api = useChatApi()
  const toast = useAppToast()
  const drafts = useChatDrafts()
  const auth = useAuthStore()

  const conversations = useState<ChatConversation[]>('chat-conversations', () => [])
  const nextCursor = useState<string | null>('chat-next-cursor', () => null)
  const loaded = useState('chat-loaded', () => false)
  const loadError = useState<string | null>('chat-load-error', () => null)
  const unreadTotal = useState('chat-unread-total', () => 0)
  const messages = useState<Record<number, PendingChatMessage[]>>('chat-messages', () => ({}))
  const hasOlder = useState<Record<number, boolean>>('chat-has-older', () => ({}))
  const hasNewer = useState<Record<number, boolean>>('chat-has-newer', () => ({}))
  const typing = useState<Record<number, TypingPerson[]>>('chat-typing', () => ({}))
  const invites = useState<ChatInvite[]>('chat-invites', () => [])
  const connected = useState('chat-connected', () => false)
  const activeId = useState<number | null>('chat-active-id', () => null)
  // The latest message someone else sent me, live; `seq` changes with each one (new-message pop-ups watch it)
  const incoming = useState<{ seq: number, message: ChatMessage } | null>('chat-incoming', () => null)

  // ---- Conversations ----

  function upsertConversation(conversation: ChatConversation) {
    const others = conversations.value.filter(item => item.id !== conversation.id)
    conversations.value = [...others, conversation].sort(byActivity)
  }

  function dropConversation(id: number) {
    conversations.value = conversations.value.filter(item => item.id !== id)
    const { [id]: _removed, ...rest } = messages.value
    messages.value = rest
  }

  function findConversation(id: number) {
    return conversations.value.find(item => item.id === id) ?? null
  }

  /** Loads the first page of conversations (or the next one with more = true). */
  async function loadConversations(more = false) {
    if (more && (loadingMoreConversations || !nextCursor.value)) return
    loadingMoreConversations = more
    try {
      const page = await api.conversations(more ? nextCursor.value : null)
      if (more) {
        const known = new Set(conversations.value.map(item => item.id))
        conversations.value = [...conversations.value, ...page.items.filter(item => !known.has(item.id))].sort(byActivity)
      } else {
        // Keep conversations opened directly (e.g. a group just joined) that the first page doesn't hold
        const fresh = new Set(page.items.map(item => item.id))
        const extra = conversations.value.filter(item => !fresh.has(item.id) && item.id === activeId.value)
        conversations.value = [...page.items, ...extra].sort(byActivity)
      }
      nextCursor.value = page.nextCursor
      loaded.value = true
      loadError.value = null
    } catch {
      loadError.value = 'Unable to load conversations'
    } finally {
      if (more) loadingMoreConversations = false
    }
  }

  /**
   * Re-reads one conversation; drops it when it is no longer readable. It joins my list only when I'm a member
   * (an admin reading a support thread isn't), matching what the REST list returns.
   */
  async function refreshConversation(id: number) {
    try {
      const conversation = await api.conversation(id)
      if (conversation.myRole !== null || findConversation(id)) upsertConversation(conversation)
      return conversation
    } catch {
      dropConversation(id)
      return null
    }
  }

  async function loadUnread() {
    try {
      unreadTotal.value = (await api.unreadCount()).total
    } catch {
      // The badge catches up with the next unread event
    }
  }

  async function loadInvites() {
    try {
      invites.value = await api.invites()
    } catch {
      // Shown again on the next reconnect or visit to the invites page
    }
  }

  // ---- Messages ----
  //
  // Each open conversation holds a window of its history, never all of it: one page on open, more pages as the
  // reader scrolls either way, and the far end is dropped once the window passes MAX_WINDOW messages. hasOlder and
  // hasNewer say whether the server has more beyond each edge; while hasNewer is set, live messages are not
  // appended (they would leave a gap) and the thread offers "jump to latest" instead.

  function confirmedIds(id: number) {
    return (messages.value[id] ?? []).filter(item => !item.pending && !item.failed && item.id > 0).map(item => item.id)
  }

  function lastConfirmedId(id: number) {
    return Math.max(0, ...confirmedIds(id))
  }

  function setFlag(flags: Ref<Record<number, boolean>>, id: number, value: boolean) {
    if (Boolean(flags.value[id]) !== value) flags.value = { ...flags.value, [id]: value }
  }

  function setMessages(id: number, list: PendingChatMessage[]) {
    const byId = new Map<number, PendingChatMessage>()
    for (const item of list) {
      if (item.id > 0) byId.set(item.id, item)
    }
    const confirmed = [...byId.values()].sort((a, b) => a.id - b.id)
    const pending = list.filter(item => item.id <= 0)
    messages.value = { ...messages.value, [id]: [...confirmed, ...pending] }
    touchCache(id)
  }

  /** Keeps the most recently used threads in memory; the rest reload from REST when reopened. */
  function touchCache(id: number) {
    threadOrder = [id, ...threadOrder.filter(item => item !== id)]
    if (threadOrder.length <= MAX_CACHED_THREADS) return
    const keep = new Set(threadOrder.slice(0, MAX_CACHED_THREADS))
    if (activeId.value) keep.add(activeId.value)
    threadOrder = threadOrder.filter(item => keep.has(item))
    const kept: Record<number, PendingChatMessage[]> = {}
    for (const [key, value] of Object.entries(messages.value)) {
      if (keep.has(Number(key))) kept[Number(key)] = value
    }
    messages.value = kept
  }

  /** Adds or replaces a message, matching a pending copy by clientMessageId. */
  function upsertMessage(message: ChatMessage) {
    const list = messages.value[message.conversationId]
    if (!list) return
    const known = list.some(item => item.id === message.id
      || (message.clientMessageId && item.clientMessageId === message.clientMessageId))
    // Beyond the window's newer edge: leave it for "jump to latest" rather than open a gap
    if (!known && hasNewer.value[message.conversationId]) return
    const rest = list.filter(item => item.id !== message.id
      && !(message.clientMessageId && item.clientMessageId === message.clientMessageId))
    setMessages(message.conversationId, [...rest, message])
    trimWindow(message.conversationId, 'older')
  }

  /** Drops messages from one end once the window is too large, so long histories stay light. */
  function trimWindow(id: number, dropFrom: 'older' | 'newer') {
    const list = messages.value[id] ?? []
    const confirmed = list.filter(item => item.id > 0)
    if (confirmed.length <= MAX_WINDOW) return
    const pending = list.filter(item => item.id <= 0)
    const kept = dropFrom === 'older' ? confirmed.slice(-MAX_WINDOW) : confirmed.slice(0, MAX_WINDOW)
    messages.value = { ...messages.value, [id]: dropFrom === 'older' ? [...kept, ...pending] : kept }
    setFlag(dropFrom === 'older' ? hasOlder : hasNewer, id, true)
  }

  /**
   * Opens a thread. With unread messages it starts at the first unread one (a little history above it), like
   * any chat app; otherwise at the newest. A thread already in memory only fetches what it missed.
   * Returns the id of the last message read before opening, for the "New messages" divider.
   */
  async function openThread(id: number) {
    activeId.value = id
    const conversation = findConversation(id)
    const lastRead = conversation?.lastReadMessageId ?? 0
    const unread = conversation?.unread ?? 0
    if (messages.value[id] && !unread) {
      touchCache(id)
      await catchUp(id)
    } else if (unread > 0 && lastRead > 0) {
      await loadAround(id, lastRead)
    } else {
      await jumpToLatest(id)
    }
    markRead(id)
    return unread > 0 ? lastRead : null
  }

  /** Removes a message from my own view only (everyone else still sees it). */
  async function deleteForMe(message: ChatMessage) {
    await api.deleteForMe(message.id)
    removeLocally(message.conversationId, message.id)
    loadUnread()
  }

  function removeLocally(conversationId: number, messageId: number) {
    const list = messages.value[conversationId]
    if (list) messages.value = { ...messages.value, [conversationId]: list.filter(item => item.id !== messageId) }
    const conversation = findConversation(conversationId)
    // The list preview falls back to an earlier message; the server knows which
    if (conversation?.lastMessage?.id === messageId) refreshConversation(conversationId)
  }

  /** Makes sure a message is in the loaded window (for jumping to a quoted one); false when it no longer exists. */
  async function showMessage(conversationId: number, messageId: number) {
    if ((messages.value[conversationId] ?? []).some(item => item.id === messageId)) return true
    await loadAround(conversationId, messageId)
    return (messages.value[conversationId] ?? []).some(item => item.id === messageId)
  }

  /** The page just before and after a message, for opening at the first unread one. */
  async function loadAround(id: number, lastRead: number) {
    const [before, after] = await Promise.all([
      api.messages(id, { before: lastRead + 1, limit: CONTEXT_SIZE }),
      api.messages(id, { after: lastRead, limit: PAGE_SIZE }),
    ])
    setMessages(id, [...before.items, ...after.items])
    setFlag(hasOlder, id, before.hasMore)
    setFlag(hasNewer, id, after.hasMore)
  }

  /** Replaces the window with the newest page. */
  async function jumpToLatest(id: number) {
    const page = await api.messages(id, { limit: PAGE_SIZE })
    const pending = (messages.value[id] ?? []).filter(item => item.id <= 0)
    setMessages(id, [...page.items, ...pending])
    setFlag(hasOlder, id, page.hasMore)
    setFlag(hasNewer, id, false)
  }

  function closeThread(id: number) {
    if (activeId.value === id) activeId.value = null
  }

  async function loadOlder(id: number) {
    const oldest = Math.min(...confirmedIds(id))
    if (!Number.isFinite(oldest)) return
    const page = await api.messages(id, { before: oldest, limit: PAGE_SIZE })
    setMessages(id, [...page.items, ...(messages.value[id] ?? [])])
    setFlag(hasOlder, id, page.hasMore)
    trimWindow(id, 'newer')
  }

  async function loadNewer(id: number) {
    const newest = lastConfirmedId(id)
    if (!newest) return
    const page = await api.messages(id, { after: newest, limit: PAGE_SIZE })
    setMessages(id, [...(messages.value[id] ?? []), ...page.items])
    setFlag(hasNewer, id, page.hasMore)
    trimWindow(id, 'older')
  }

  /** After a reconnect or a revisit: one page of what was missed, or a gap the reader can jump across. */
  async function catchUp(id: number) {
    if (hasNewer.value[id]) return
    const newest = lastConfirmedId(id)
    if (!newest) {
      await jumpToLatest(id)
      return
    }
    const page = await api.messages(id, { after: newest, limit: PAGE_SIZE })
    setMessages(id, [...(messages.value[id] ?? []), ...page.items])
    if (page.hasMore) setFlag(hasNewer, id, true)
    trimWindow(id, 'older')
  }

  // ---- Sending ----

  function publish(command: string, body: unknown) {
    if (!client?.connected) return false
    client.publish({ destination: `/app/chat.${command}`, body: JSON.stringify(body) })
    return true
  }

  /** Sends a message, shown at once and confirmed by the server. A retry reuses its clientMessageId. */
  /** Sends a message, optionally as a reply to one in this thread; shown at once, confirmed by the server. */
  async function send(conversationId: number, body: string, files: ChatOutgoingFile[] = [], me?: ChatPerson | null,
    replyTo?: ChatMessage | null, mentions: ChatPerson[] = []) {
    // Reading old history: bring the newest messages back first, so the new one lands after them
    if (hasNewer.value[conversationId]) await jumpToLatest(conversationId).catch(() => {})
    const clientMessageId = newClientId()
    const optimistic: PendingChatMessage = {
      id: -Date.now(),
      conversationId,
      kind: 'text',
      sender: me ?? null,
      body: body.trim() || null,
      deleted: false,
      hidden: false,
      attachments: [],
      reactions: [],
      editedAt: null,
      mentions,
      answerId: null,
      answer: false,
      forwardedFrom: null,
      forwarded: false,
      // Shown straight away from what's on screen; the server's copy replaces it
      replyTo: replyTo
        ? { id: replyTo.id, sender: replyTo.sender, preview: previewOf(replyTo), unavailable: replyTo.deleted || replyTo.hidden }
        : null,
      clientMessageId,
      mine: true,
      createdAt: new Date().toISOString(),
      pending: true,
      files,
      replyToMessageId: replyTo?.id ?? null,
      mentionUserIds: mentions.flatMap(person => person.id ? [person.id] : []),
    }
    setMessages(conversationId, [...(messages.value[conversationId] ?? []), optimistic])
    await deliver(optimistic)
  }

  /** Whether a message @mentions the signed-in person. */
  function mentionsMe(message: ChatMessage) {
    const myId = auth.user?.userId
    return Boolean(myId && message.mentions?.some(person => person.id === myId))
  }

  /**
   * The conversation follows a change to one of its messages: the list preview when it's the newest one, and its
   * pin (a new preview after an edit; gone once unsent or hidden).
   */
  function syncPreview(message: ChatMessage) {
    const conversation = findConversation(message.conversationId)
    if (!conversation) return
    const isLast = conversation.lastMessage?.id === message.id
    const pinned = conversation.pins.some(pin => pin.messageId === message.id)
    if (!isLast && !pinned) return
    const gone = message.deleted || message.hidden
    upsertConversation({
      ...conversation,
      lastMessage: isLast && conversation.lastMessage ? { ...conversation.lastMessage, preview: previewOf(message) } : conversation.lastMessage,
      pins: pinned
        ? conversation.pins.flatMap(pin => pin.messageId !== message.id ? [pin] : gone ? [] : [{ ...pin, preview: previewOf(message) }])
        : conversation.pins,
    })
  }

  /** Changes the text of my own message: shown at once, then the server's copy; put back if it fails. */
  async function editMessage(message: ChatMessage, body: string, mentions?: ChatPerson[]) {
    const text = body.trim() || null
    const edited = { ...message, body: text, editedAt: new Date().toISOString(), mentions: mentions ?? message.mentions }
    upsertMessage(edited)
    syncPreview(edited)
    try {
      const saved = await api.editMessage(message.id, text, mentions?.flatMap(person => person.id ? [person.id] : []))
      upsertMessage(saved)
      syncPreview(saved)
    } catch (err) {
      upsertMessage(message)
      syncPreview(message)
      throw err
    }
  }

  /** Reacts with an emoji, or takes it back when it's already mine: shown at once, then the server's copy. */
  async function toggleReaction(message: ChatMessage, emoji: string, me: ChatPerson | null) {
    const next = message.reactions.some(reaction => reaction.mine && reaction.emoji === emoji) ? null : emoji
    upsertMessage({ ...message, reactions: withMyReaction(message.reactions, next, me) })
    try {
      upsertMessage(next ? await api.react(message.id, next) : await api.unreact(message.id))
    } catch (err) {
      upsertMessage(message)
      throw err
    }
  }

  async function retry(message: PendingChatMessage) {
    const list = messages.value[message.conversationId] ?? []
    setMessages(message.conversationId, list.map(item => item.clientMessageId === message.clientMessageId
      ? { ...item, failed: false, pending: true }
      : item))
    await deliver({ ...message, failed: false, pending: true })
  }

  function discard(message: PendingChatMessage) {
    const list = messages.value[message.conversationId] ?? []
    setMessages(message.conversationId, list.filter(item => item.clientMessageId !== message.clientMessageId))
  }

  async function deliver(message: PendingChatMessage) {
    const files = message.files ?? []
    const payload = {
      conversationId: message.conversationId,
      clientMessageId: message.clientMessageId,
      body: message.body,
      attachmentIds: [] as string[],
      replyToMessageId: message.replyToMessageId ?? null,
      mentionUserIds: message.mentionUserIds ?? [],
    }
    // Attachments go over REST, so a file never travels in a WebSocket frame
    if (!files.length && publish('send', payload)) {
      // No ack (the connection dropped mid-send): offer a retry, which the clientMessageId makes safe
      setTimeout(() => {
        const still = (messages.value[message.conversationId] ?? [])
          .some(item => item.clientMessageId === message.clientMessageId && item.pending)
        if (still) markFailed(message.conversationId, message.clientMessageId)
      }, ACK_TIMEOUT_MS)
      return
    }
    try {
      const saved = await api.sendMessage(message.conversationId, {
        clientMessageId: payload.clientMessageId!,
        body: payload.body,
        attachments: files.length
          ? files.map(file => ({ fileId: file.fileId, caption: file.caption?.trim() || null, durationMs: file.durationMs ?? null }))
          : undefined,
        replyToMessageId: payload.replyToMessageId,
        mentionUserIds: payload.mentionUserIds,
      })
      upsertMessage(saved)
      onMessageCreated(saved)
    } catch (error) {
      markFailed(message.conversationId, message.clientMessageId)
      throw error
    }
  }

  function markFailed(conversationId: number | undefined, clientMessageId: string | null | undefined) {
    if (!conversationId || !clientMessageId) return
    const list = messages.value[conversationId] ?? []
    setMessages(conversationId, list.map(item => item.clientMessageId === clientMessageId
      ? { ...item, pending: false, failed: true }
      : item))
  }

  // ---- Read state and typing ----

  function threadVisible(id: number) {
    return import.meta.client && activeId.value === id && document.visibilityState === 'visible' && document.hasFocus()
  }

  /** Marks the open thread read up to its newest message, a moment after it shows. */
  function markRead(id: number) {
    const previous = readTimers.get(id)
    if (previous) clearTimeout(previous)
    readTimers.set(id, setTimeout(async () => {
      readTimers.delete(id)
      const conversation = findConversation(id)
      const newest = lastConfirmedId(id)
      if (!threadVisible(id) || !newest || (conversation && conversation.lastReadMessageId >= newest)) return
      if (conversation) upsertConversation({ ...conversation, unread: 0, unreadMentions: 0, lastReadMessageId: newest })
      if (!publish('read', { conversationId: id, messageId: newest })) {
        await api.markRead(id, newest).catch(() => {})
        await loadUnread()
      }
    }, READ_DEBOUNCE_MS))
  }

  /** Tells the others I'm typing, at most every few seconds. */
  function notifyTyping(id: number) {
    const now = Date.now()
    if ((typingSentAt[id] ?? 0) + TYPING_SENT_EVERY_MS > now) return
    typingSentAt[id] = now
    publish('typing', { conversationId: id })
  }

  function showTyping(conversationId: number, user: ChatPerson | null) {
    if (!user) return
    const key = `${conversationId}:${user.id}`
    const others = (typing.value[conversationId] ?? []).filter(item => item.id !== user.id)
    typing.value = { ...typing.value, [conversationId]: [...others, { id: user.id, name: user.name, until: Date.now() + TYPING_SHOWN_MS }] }
    if (typingTimers[key]) clearTimeout(typingTimers[key])
    typingTimers[key] = setTimeout(() => clearTyping(conversationId, user.id), TYPING_SHOWN_MS)
  }

  function clearTyping(conversationId: number, userId: string | null) {
    const list = (typing.value[conversationId] ?? []).filter(item => item.id !== userId)
    typing.value = { ...typing.value, [conversationId]: list }
  }

  // ---- Live events ----

  function onMessageCreated(message: ChatMessage) {
    if (!message.mine && message.kind === 'text' && !message.deleted && !message.hidden) {
      incoming.value = { seq: (incoming.value?.seq ?? 0) + 1, message }
    }
    const conversation = findConversation(message.conversationId)
    if (!conversation) {
      refreshConversation(message.conversationId)
      return
    }
    const fromOther = !message.mine && message.kind === 'text'
    const isNewer = !conversation.lastMessage || message.id >= conversation.lastMessage.id
    upsertConversation({
      ...conversation,
      lastMessage: isNewer
        ? { id: message.id, preview: previewOf(message), sender: message.sender, createdAt: message.createdAt }
        : conversation.lastMessage,
      lastActivityAt: isNewer ? message.createdAt : conversation.lastActivityAt,
      unread: fromOther && !threadVisible(message.conversationId) ? conversation.unread + 1 : conversation.unread,
      unreadMentions: fromOther && !threadVisible(message.conversationId) && mentionsMe(message)
        ? conversation.unreadMentions + 1
        : conversation.unreadMentions,
    })
    if (message.sender?.id) clearTyping(message.conversationId, message.sender.id)
    if (!fromOther) return
    if (threadVisible(message.conversationId)) {
      markRead(message.conversationId)
    } else {
      publish('delivered', { conversationId: message.conversationId, messageId: message.id })
    }
  }

  function handle(event: ChatEvent) {
    switch (event.type) {
      case 'message.created':
        upsertMessage(event.data)
        onMessageCreated(event.data)
        break
      case 'message.updated':
        // Only messages in the loaded window; one outside it is read fresh when the reader scrolls there
        if ((messages.value[event.data.conversationId] ?? []).some(item => item.id === event.data.id)) upsertMessage(event.data)
        syncPreview(event.data)
        break
      case 'ack':
        upsertMessage(event.data.message)
        onMessageCreated(event.data.message)
        break
      case 'error':
        markFailed(event.data.conversationId, event.data.clientMessageId)
        if (event.data.code === 'not_found' && event.data.conversationId) dropConversation(event.data.conversationId)
        toast.error('Message not sent', event.data.message)
        break
      case 'read':
      case 'delivered': {
        const conversation = findConversation(event.data.conversationId)
        if (!conversation || conversation.type !== 'direct' || conversation.peer?.id !== event.data.userId) break
        const receipt = conversation.peerReceipt ?? { deliveredMessageId: 0, readMessageId: 0 }
        upsertConversation({
          ...conversation,
          peerReceipt: event.type === 'read'
            ? { readMessageId: Math.max(receipt.readMessageId, event.data.messageId), deliveredMessageId: Math.max(receipt.deliveredMessageId, event.data.messageId) }
            : { ...receipt, deliveredMessageId: Math.max(receipt.deliveredMessageId, event.data.messageId) },
        })
        break
      }
      case 'typing':
        showTyping(event.data.conversationId, event.data.user)
        break
      case 'unread':
        unreadTotal.value = event.data.total
        break
      case 'conversation.created':
      case 'conversation.updated':
        upsertConversation(event.data)
        break
      case 'member.joined':
      case 'member.left':
      case 'member.role':
        refreshConversation(event.data.conversationId)
        break
      case 'invite.received':
        invites.value = [event.data, ...invites.value.filter(item => item.id !== event.data.id)]
        toast.info('Group invite', `You're invited to join "${event.data.groupTitle}"`)
        break
      case 'invite.revoked':
        invites.value = invites.value.filter(item => item.id !== event.data.inviteId)
        break
      case 'message.removed':
        removeLocally(event.data.conversationId, event.data.messageId)
        break
      case 'presence': {
        const { userId, presence } = event.data
        conversations.value
          .filter(item => item.type === 'direct' && item.peer?.id === userId)
          .forEach(item => upsertConversation({ ...item, peerPresence: presence }))
        break
      }
      case 'access.lost':
        if (activeId.value === event.data.conversationId) {
          toast.warning('Conversation closed', 'You no longer have access to this conversation.')
        }
        dropConversation(event.data.conversationId)
        break
    }
  }

  // ---- Connection ----

  /** Opens the live connection and loads conversations, invites and the unread count. Call once signed in. */
  function connect() {
    if (!import.meta.client || client) return
    backendBase = String(useRuntimeConfig().public.backendUrl || window.location.origin).replace(/\/+$/, '')
    loadConversations()
    loadInvites()
    loadUnread()

    client = new Client({
      reconnectDelay: RECONNECT_DELAY_MS,
      heartbeatIncoming: HEARTBEAT_MS,
      heartbeatOutgoing: HEARTBEAT_MS,
      // Tickets work once and for a minute, so every attempt gets a fresh one
      beforeConnect: async () => {
        if (!client) return
        try {
          const ticket = await api.socketTicket()
          client.brokerURL = socketUrl(ticket.url, ticket.ticket)
        } catch {
          // Signed out or the backend is down: this attempt fails and the next one asks again
          client.brokerURL = socketUrl('/ws/chat', 'unavailable')
        }
      },
      onConnect: () => {
        connected.value = true
        client?.subscribe('/user/queue/chat', (frame: IMessage) => {
          try {
            handle(JSON.parse(frame.body) as ChatEvent)
          } catch (error) {
            console.error('Unreadable chat event', error)
          }
        })
        // Whatever happened while disconnected comes back through REST
        loadConversations()
        loadInvites()
        loadUnread()
        if (activeId.value) catchUp(activeId.value).catch(() => {})
      },
      onWebSocketClose: () => {
        connected.value = false
      },
      onStompError: (frame) => {
        console.warn('Chat connection error', frame.headers.message)
      },
    })
    client.activate()
  }

  /** Closes the connection and forgets everything; call on sign-out. */
  function disconnect() {
    const current = client
    client = null
    current?.deactivate().catch(() => {})
    readTimers.forEach(clearTimeout)
    readTimers.clear()
    Object.values(typingTimers).forEach(clearTimeout)
    typingTimers = {}
    typingSentAt = {}
    conversations.value = []
    nextCursor.value = null
    loaded.value = false
    loadError.value = null
    unreadTotal.value = 0
    messages.value = {}
    hasOlder.value = {}
    hasNewer.value = {}
    threadOrder = []
    typing.value = {}
    incoming.value = null
    // A shared computer shouldn't keep someone's unsent messages after they sign out
    drafts.clearAll()
    invites.value = []
    connected.value = false
    activeId.value = null
  }

  return {
    conversations, nextCursor, loaded, loadError, unreadTotal, messages, hasOlder, hasNewer, typing, invites, connected, activeId, incoming,
    connect, disconnect, loadConversations, refreshConversation, upsertConversation, dropConversation, findConversation,
    openThread, closeThread, loadOlder, loadNewer, jumpToLatest, catchUp, send, deleteForMe, showMessage, retry, discard, upsertMessage, markRead, notifyTyping,
    toggleReaction, editMessage, mentionsMe,
    loadInvites, loadUnread,
  }
}
