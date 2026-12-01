import type {
  ChatBlockedUser,
  ChatConversation,
  ChatConversationPage,
  ChatGroupCreated,
  ChatGroupMember,
  ChatInvite,
  ChatInviteResult,
  ChatMemberPage,
  ChatMessage,
  ChatMessagePage,
  ChatOutgoingFile,
  ChatReportContext,
  ChatRestriction,
  ChatRole,
  ChatSearchPage,
  ChatSearchParams,
  ChatSettings,
  ChatSocketTicket,
  ChatUnreadCount,
  CreateGroupBody,
  DirectMessagePolicy,
  SupportPage,
  UpdateGroupBody,
} from '~/types/chat'


function q(values: Record<string, string | number | null | undefined>) {
  const query: Record<string, string> = {}
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== '') query[key] = String(value)
  }
  return query
}

/** Chat over REST: direct messages, course channels, groups, invites, support, settings and the admin tools. */
export function useChatApi() {
  // ---- Conversations and messages ----
  const socketTicket = () => $fetch<ChatSocketTicket>(`/api/me/chat/socket-ticket`, { method: 'POST' })
  /** My conversations; with hidden, the ones I hid from my list instead. */
  const conversations = (cursor?: string | null, limit = 30, hidden = false) =>
    $fetch<ChatConversationPage>(`/api/me/chat/conversations`, { query: q({ cursor, limit, hidden: hidden ? 'true' : null }) })
  const unreadCount = () => $fetch<ChatUnreadCount>(`/api/me/chat/unread-count`)
  const conversation = (id: number) => $fetch<ChatConversation>(`/api/me/chat/conversations/${id}`)
  const updateConversation = (id: number, body: { muted?: boolean, hidden?: boolean, pinned?: boolean }) =>
    $fetch<ChatConversation>(`/api/me/chat/conversations/${id}`, { method: 'PATCH', body })
  const openDirect = (userId: string) =>
    $fetch<ChatConversation>(`/api/me/chat/conversations/direct`, { method: 'POST', body: { userId } })
  const openSupport = () => $fetch<ChatConversation>(`/api/me/chat/conversations/support`, { method: 'POST' })
  const courseChannel = (slug: string) =>
    $fetch<ChatConversation>(`/api/me/chat/courses/${encodeURIComponent(slug)}/channel`)
  const messages = (id: number, options: { before?: number, after?: number, limit?: number } = {}) =>
    $fetch<ChatMessagePage>(`/api/me/chat/conversations/${id}/messages`, { query: q(options) })
  /** `attachments` (files with captions) is used instead of `attachmentIds` when given. */
  const sendMessage = (id: number, body: { clientMessageId: string, body?: string | null, attachmentIds?: string[], attachments?: ChatOutgoingFile[], replyToMessageId?: number | null, mentionUserIds?: string[] }) =>
    $fetch<ChatMessage>(`/api/me/chat/conversations/${id}/messages`, { method: 'POST', body })
  const markRead = (id: number, messageId: number) =>
    $fetch<number>(`/api/me/chat/conversations/${id}/read`, { method: 'PUT', body: { messageId } })
  /** Messages containing the text in my conversations, newest first; filters narrow it down. */
  const searchMessages = (params: ChatSearchParams) =>
    $fetch<ChatSearchPage>(`/api/me/chat/search`, { query: q({ ...params }) })
  /** Changes the text of my own message, within the edit window. */
  /** `mentionUserIds` replaces who it @mentions; left out, the mentions stay. */
  const editMessage = (messageId: number, body: string | null, mentionUserIds?: string[]) =>
    $fetch<ChatMessage>(`/api/me/chat/messages/${messageId}`, { method: 'PATCH', body: { body, mentionUserIds } })
  /** Sends a copy of a message, files included, into up to 5 of my conversations. */
  const forwardMessage = (messageId: number, conversationIds: number[]) =>
    $fetch<ChatMessage[]>(`/api/me/chat/messages/${messageId}/forward`, { method: 'POST', body: { conversationIds } })
  const deleteMessage = (messageId: number) => $fetch<ChatMessage>(`/api/me/chat/messages/${messageId}`, { method: 'DELETE' })
  /** Removes a message from my own view only. */
  const deleteForMe = (messageId: number) => $fetch(`/api/me/chat/messages/${messageId}/for-me`, { method: 'DELETE' })
  const hideMessage = (messageId: number) => $fetch<ChatMessage>(`/api/me/chat/messages/${messageId}/hide`, { method: 'POST' })
  /** Reacts with one of REACTIONS (app/utils/chatEmoji.ts), replacing my earlier reaction. */
  const react = (messageId: number, emoji: string) =>
    $fetch<ChatMessage>(`/api/me/chat/messages/${messageId}/reaction`, { method: 'PUT', body: { emoji } })
  /** Pins a message at the top of its conversation; returns the conversation with its pins. */
  const pinMessage = (messageId: number) => $fetch<ChatConversation>(`/api/me/chat/messages/${messageId}/pin`, { method: 'PUT' })
  const unpinMessage = (messageId: number) => $fetch<ChatConversation>(`/api/me/chat/messages/${messageId}/pin`, { method: 'DELETE' })
  /** Marks a reply as the answer to the message it quotes (group and course chats); returns the reply. */
  const markAnswer = (messageId: number) => $fetch<ChatMessage>(`/api/me/chat/messages/${messageId}/answer`, { method: 'PUT' })
  const unmarkAnswer = (messageId: number) => $fetch<ChatMessage>(`/api/me/chat/messages/${messageId}/answer`, { method: 'DELETE' })
  const unreact = (messageId: number) => $fetch<ChatMessage>(`/api/me/chat/messages/${messageId}/reaction`, { method: 'DELETE' })

  // ---- People ----
  const courseMembers = (slug: string, query?: string, cursor?: string | null, limit = 20) =>
    $fetch<ChatMemberPage>(`/api/me/chat/courses/${encodeURIComponent(slug)}/members`, { query: q({ q: query, cursor, limit }) })
  const settings = () => $fetch<ChatSettings>(`/api/me/chat/settings`)
  const saveSettings = (body: { directMessages: DirectMessagePolicy, showPresence?: boolean }) =>
    $fetch<ChatSettings>(`/api/me/chat/settings`, { method: 'PUT', body })
  const blocks = () => $fetch<ChatBlockedUser[]>(`/api/me/chat/blocks`)
  const block = (userId: string) => $fetch(`/api/me/chat/blocks/${encodeURIComponent(userId)}`, { method: 'PUT' })
  const unblock = (userId: string) => $fetch(`/api/me/chat/blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' })

  // ---- Groups and invites ----
  const courseGroups = (slug: string) => $fetch<ChatConversation[]>(`/api/me/chat/courses/${encodeURIComponent(slug)}/groups`)
  const createGroup = (slug: string, body: CreateGroupBody) =>
    $fetch<ChatGroupCreated>(`/api/me/chat/courses/${encodeURIComponent(slug)}/groups`, { method: 'POST', body })
  const updateGroup = (id: number, body: UpdateGroupBody) =>
    $fetch<ChatConversation>(`/api/me/chat/groups/${id}`, { method: 'PATCH', body })
  const archiveGroup = (id: number) => $fetch(`/api/me/chat/groups/${id}`, { method: 'DELETE' })
  const groupMembers = (id: number) => $fetch<ChatGroupMember[]>(`/api/me/chat/groups/${id}/members`)
  const invite = (id: number, userIds: string[]) =>
    $fetch<{ results: ChatInviteResult[] }>(`/api/me/chat/groups/${id}/invites`, { method: 'POST', body: { userIds } })
  const revokeInvite = (id: number, inviteId: number) => $fetch(`/api/me/chat/groups/${id}/invites/${inviteId}`, { method: 'DELETE' })
  const removeMember = (id: number, userId: string) =>
    $fetch(`/api/me/chat/groups/${id}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' })
  const changeRole = (id: number, userId: string, role: Exclude<ChatRole, 'owner'>) =>
    $fetch<ChatGroupMember>(`/api/me/chat/groups/${id}/members/${encodeURIComponent(userId)}/role`, { method: 'PUT', body: { role } })
  const transfer = (id: number, userId: string) => $fetch(`/api/me/chat/groups/${id}/transfer`, { method: 'POST', body: { userId } })
  const leave = (id: number) => $fetch(`/api/me/chat/groups/${id}/leave`, { method: 'POST' })
  const invites = () => $fetch<ChatInvite[]>(`/api/me/chat/invites`)
  const acceptInvite = (inviteId: number) => $fetch<ChatConversation>(`/api/me/chat/invites/${inviteId}/accept`, { method: 'POST' })
  const declineInvite = (inviteId: number) => $fetch(`/api/me/chat/invites/${inviteId}/decline`, { method: 'POST' })

  // ---- Admin ----
  const supportThreads = (status: 'open' | 'closed', page = 0, size = 20) =>
    $fetch<SupportPage>('/api/admin/chat/support', { query: q({ status, page, size }) })
  const closeSupport = (id: number) => $fetch<ChatConversation>(`/api/admin/chat/support/${id}/close`, { method: 'POST' })
  const reportContext = (reportId: number) => $fetch<ChatReportContext>(`/api/admin/chat/reports/${reportId}/context`)
  const restrict = (userId: string, until: string, reason: string) =>
    $fetch<ChatRestriction>(`/api/admin/chat/restrictions/${encodeURIComponent(userId)}`, { method: 'POST', body: { until, reason } })
  const liftRestriction = (userId: string) =>
    $fetch(`/api/admin/chat/restrictions/${encodeURIComponent(userId)}`, { method: 'DELETE' })

  return {
    socketTicket, conversations, unreadCount, conversation, updateConversation, openDirect, openSupport, courseChannel,
    messages, sendMessage, markRead, searchMessages, editMessage, forwardMessage, deleteMessage, deleteForMe, hideMessage, react, unreact, pinMessage, unpinMessage, markAnswer, unmarkAnswer,
    courseMembers, settings, saveSettings, blocks, block, unblock,
    courseGroups, createGroup, updateGroup, archiveGroup, groupMembers, invite, revokeInvite, removeMember, changeRole,
    transfer, leave, invites, acceptInvite, declineInvite,
    supportThreads, closeSupport, reportContext, restrict, liftRestriction,
  }
}
