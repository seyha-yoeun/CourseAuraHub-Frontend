// Emoji offered in chat. REACTIONS must match the backend's allowed list (chat/service/ChatReactions.java).

export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🎉'] as const

export type ChatReactionEmoji = typeof REACTIONS[number]

/** The message box's emoji picker, by section. Labels are English source text for t(). */
export const PICKER_EMOJI: { label: string, emoji: string[] }[] = [
  {
    label: 'Smileys',
    emoji: ['😀', '😁', '😂', '🤣', '😊', '🙂', '😉', '😍', '🥰', '😘', '😎', '🤩', '🤗', '🤔', '😅', '😌', '😴', '🥲', '😢', '😭', '😮', '😱', '😤', '😡'],
  },
  {
    label: 'Gestures',
    emoji: ['👍', '👎', '👏', '🙌', '🙏', '💪', '👋', '🤝', '✌️', '👌', '🤞', '👀'],
  },
  {
    label: 'Study & more',
    emoji: ['📚', '📝', '💡', '🎓', '🧠', '💻', '⏰', '✅', '❌', '🔥', '✨', '🎉', '❤️', '💯', '🚀', '⭐'],
  },
]
