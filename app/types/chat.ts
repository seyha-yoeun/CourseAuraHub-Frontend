// Chat shapes, field for field as the backend's ChatDtos sends them. Enum values arrive lowercase.

export type ConversationType = 'direct' | 'course' | 'group' | 'support'
export type ConversationStatus = 'active' | 'archived' | 'open' | 'closed'
export type ChatRole = 'owner' | 'admin' | 'member'
export type DirectMessagePolicy = 'course_members' | 'staff_only' | 'nobody'
export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired'
export type InviteResultStatus = 'invited' | 'already_invited' | 'already_member' | 'unavailable' | 'group_full'

/** Someone in chat. Learners see other learners by a short name ("Jane L."); staff are shown in full. */
export interface ChatPerson {
  id: string | null
  name: string
  avatarUrl: string | null
  /** An instructor or admin */
  staff: boolean
}

export interface ChatAttachment {
  id: number
  fileName: string
  contentType: string
  size: number
  /** A short-lived signed link that opens the file; null when file storage is off */
  url: string | null
  /** The same file as a download under its name */
  downloadUrl: string | null
  /** What the sender wrote about it */
  caption: string | null
  /** How long a voice message is */
  durationMs: number | null
}

/** A file going out with a message: an upload's id, and what the sender wrote about it. */
export interface ChatOutgoingFile {
  fileId: string
  caption?: string | null
  durationMs?: number | null
}

/** Everyone who reacted to a message with one emoji. */
export interface ChatReaction {
  emoji: string
  count: number
  /** I'm one of them */
  mine: boolean
  /** The most recent few of them (at most 3, newest first) */
  people: ChatPerson[]
}

/** The message a reply quotes; unavailable once it was unsent or hidden. */
export interface ChatReplyRef {
  id: number
  sender: ChatPerson | null
  preview: string
  unavailable: boolean
}

export interface ChatMessage {
  id: number
  conversationId: number
  kind: 'text' | 'system'
  /** Null for system lines */
  sender: ChatPerson | null
  /** Null once deleted or hidden */
  body: string | null
  deleted: boolean
  hidden: boolean
  attachments: ChatAttachment[]
  replyTo: ChatReplyRef | null
  /** By emoji, in the order first used; empty once deleted or hidden */
  reactions: ChatReaction[]
  /** Only on your own messages */
  clientMessageId: string | null
  mine: boolean
  createdAt: string
  /** When the sender last edited it, or null */
  editedAt: string | null
  /** People it @mentions (group and course chats); empty once deleted or hidden */
  mentions: ChatPerson[]
  /** On a question: the reply marked as its answer, or null */
  answerId: number | null
  /** This reply is the marked answer to the message it quotes */
  answer: boolean
  /** Who first wrote a forwarded message (null when they're gone, or for messages written here) */
  forwardedFrom: ChatPerson | null
  forwarded: boolean
}

/** A message on its way: shown at once, replaced when the server confirms it. */
export interface PendingChatMessage extends ChatMessage {
  pending?: boolean
  failed?: boolean
  files?: ChatOutgoingFile[]
  replyToMessageId?: number | null
  mentionUserIds?: string[]
}

/** A conversation a search hit is in, named for me */
export interface ChatConversationRef {
  id: number
  type: ConversationType
  title: string
  course: ChatCourseRef | null
  /** The other person, in direct conversations */
  peer: ChatPerson | null
}

export interface ChatSearchHit {
  message: ChatMessage
  conversation: ChatConversationRef
}

export interface ChatSearchPage {
  items: ChatSearchHit[]
  /** Pass as `before` for older hits; null when there are none */
  nextCursor: string | null
}

export type ChatSearchHas = 'file' | 'image' | 'link'

export interface ChatSearchParams {
  /** 2+ characters; may be left out when `has` is set */
  q?: string
  conversationId?: number
  senderId?: string
  has?: ChatSearchHas
  /** ISO times: sent at or after `from`, before `to` */
  from?: string
  to?: string
  before?: string | null
  limit?: number
}

export interface ChatMessagePage {
  items: ChatMessage[]
  hasMore: boolean
}

export interface ChatCourseRef {
  id: number
  slug: string
  title: string
}

export interface ChatLastMessage {
  id: number
  preview: string
  sender: ChatPerson | null
  createdAt: string
}

export interface ChatGroupInfo {
  description: string | null
  allowMemberInvites: boolean
  memberCount: number
  /** Send back with edits; a stale version is refused with 409 */
  version: number
  ownerId: string | null
}

/** Whether someone is in chat now ("Active now"), or when they last were ("Active 5m ago") */
export interface ChatPresence {
  online: boolean
  /** Null when they have never been online in chat */
  lastSeenAt: string | null
}

/** A message pinned at the top of a conversation */
export interface ChatPin {
  messageId: number
  preview: string
  sender: ChatPerson | null
  /** Null if their account is gone */
  pinnedBy: ChatPerson | null
  pinnedAt: string
}

/** How far the other person in a direct conversation has got */
export interface ChatReceipt {
  deliveredMessageId: number
  readMessageId: number
}

export interface ChatConversation {
  id: number
  type: ConversationType
  status: ConversationStatus
  title: string
  course: ChatCourseRef | null
  /** The other person, in direct conversations */
  peer: ChatPerson | null
  lastMessage: ChatLastMessage | null
  unread: number
  /** Unread messages that @mention me */
  unreadMentions: number
  muted: boolean
  /** I hid it from my list and no message has arrived since */
  hidden: boolean
  /** I keep it at the top of my list */
  pinned: boolean
  canSend: boolean
  /** Why you can't send right now, or null when you can */
  readOnlyReason: string | null
  myRole: ChatRole | null
  lastReadMessageId: number
  group: ChatGroupInfo | null
  peerReceipt: ChatReceipt | null
  /** Direct conversations only; null when the peer hides it or either of you blocked the other */
  peerPresence: ChatPresence | null
  /** Pinned messages, newest pin first */
  pins: ChatPin[]
  /** I may pin and unpin here */
  canPin: boolean
  lastActivityAt: string
}

export interface ChatConversationPage {
  items: ChatConversation[]
  nextCursor: string | null
}

export interface ChatUnreadCount {
  total: number
}

export interface ChatSocketTicket {
  ticket: string
  /** Path on the backend origin, e.g. /ws/chat */
  url: string
  expiresAt: string
}

export interface ChatSettings {
  directMessages: DirectMessagePolicy
  /** Direct contacts see when I'm active */
  showPresence: boolean
}

export interface ChatBlockedUser {
  user: ChatPerson
  blockedAt: string
}

export interface ChatMemberPage {
  items: ChatPerson[]
  nextCursor: string | null
}

export interface ChatGroupMember {
  user: ChatPerson
  role: ChatRole
  joinedAt: string
}

export interface ChatInvite {
  id: number
  conversationId: number
  groupTitle: string
  course: ChatCourseRef | null
  inviter: ChatPerson | null
  invitee: ChatPerson | null
  status: InviteStatus
  createdAt: string
  expiresAt: string
}

export interface ChatInviteResult {
  userId: string
  status: InviteResultStatus
  inviteId: number | null
}

export interface ChatGroupCreated {
  conversation: ChatConversation
  invites: ChatInviteResult[]
}

export interface CreateGroupBody {
  title: string
  description?: string
  allowMemberInvites?: boolean
  inviteUserIds?: string[]
}

export interface UpdateGroupBody {
  title?: string
  description?: string
  allowMemberInvites?: boolean
  version: number
}

// ---- Thread layout ----

/** Where a message sits in a run of messages from the same person: bubbles in a run join up like one shape. */
export type ChatRunPosition = 'single' | 'first' | 'middle' | 'last'

// ---- Message actions menu ----

/** Where a message's action menu opens: the message bubble's box on screen. */
export interface ChatMenuAnchor {
  top: number
  bottom: number
  left: number
  right: number
  // My messages sit on the right, so their menu lines up with the right edge
  alignEnd: boolean
}

export interface ChatMessageAction {
  key: string
  label: string
  icon: import('vue').Component
  danger?: boolean
  run: () => void
}

// ---- Admin-only (may include emails) ----

export interface SupportRequester {
  id: string
  name: string
  email: string
}

export interface SupportThread {
  id: number
  status: 'open' | 'closed'
  requester: SupportRequester | null
  lastMessage: ChatLastMessage | null
  createdAt: string
  lastActivityAt: string
}

export interface SupportPage {
  items: SupportThread[]
  page: number
  size: number
  total: number
}

/** A reported message with ten messages either side; viewing it is written to the admin audit log. */
export interface ChatReportContext {
  reportId: number
  conversationId: number
  conversationType: ConversationType
  course: ChatCourseRef | null
  messageId: number
  messages: ChatMessage[]
  /** Earlier texts of those messages, oldest first, so an edit can't hide what was reported */
  edits: ChatMessageEdit[]
}

export interface ChatMessageEdit {
  messageId: number
  /** The text before this edit; null when the message had only files */
  body: string | null
  editedAt: string
}

export interface ChatRestriction {
  userId: string
  until: string
  reason: string
  createdAt: string
}

// ---- Live events on /user/queue/chat ----

export interface ChatCursorEvent {
  conversationId: number
  userId: string
  messageId: number
}

export interface ChatMemberEvent {
  conversationId: number
  user: ChatPerson | null
  role: ChatRole | null
}

export type ChatEvent =
  | { type: 'message.created' | 'message.updated', data: ChatMessage }
  | { type: 'ack', data: { clientMessageId: string, message: ChatMessage } }
  | { type: 'error', data: { code: string, message: string, clientMessageId?: string, conversationId?: number } }
  | { type: 'read' | 'delivered', data: ChatCursorEvent }
  | { type: 'typing', data: { conversationId: number, user: ChatPerson | null } }
  | { type: 'unread', data: ChatUnreadCount }
  | { type: 'conversation.created' | 'conversation.updated', data: ChatConversation }
  | { type: 'member.joined' | 'member.left' | 'member.role', data: ChatMemberEvent }
  | { type: 'invite.received', data: ChatInvite }
  | { type: 'invite.revoked', data: { inviteId: number, conversationId: number } }
  | { type: 'access.lost', data: { conversationId: number } }
  | { type: 'message.removed', data: { conversationId: number, messageId: number } }
  // A direct contact came online, went offline or hid their status (presence null)
  | { type: 'presence', data: { userId: string, presence: ChatPresence | null } }
