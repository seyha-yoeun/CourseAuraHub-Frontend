import { useAuthStore } from '~/composables/useAuth'

const PREFIX = 'chat-draft:'

function storage(): Storage | null {
  try {
    return import.meta.client ? window.localStorage : null
  } catch {
    // Storage blocked (private mode, strict settings): drafts just don't survive a reload
    return null
  }
}

/**
 * Unsent text per conversation, kept in this browser (localStorage, one key per person and conversation) until
 * it's sent or the person signs out. `drafts` lets the conversation list show "Draft: …".
 */
export function useChatDrafts() {
  const auth = useAuthStore()
  const drafts = useState<Record<number, string>>('chat-drafts', () => ({}))
  const loadedFor = useState<string | null>('chat-drafts-user', () => null)

  function keyOf(conversationId: number) {
    return `${PREFIX}${auth.user?.userId ?? 'guest'}:${conversationId}`
  }

  /** Reads the signed-in person's drafts once per person. */
  function load() {
    const store = storage()
    const userId = auth.user?.userId ?? null
    if (!store || !userId || loadedFor.value === userId) return
    const mine = `${PREFIX}${userId}:`
    const found: Record<number, string> = {}
    for (let index = 0; index < store.length; index++) {
      const key = store.key(index)
      if (!key?.startsWith(mine)) continue
      const id = Number(key.slice(mine.length))
      const text = store.getItem(key)
      if (Number.isInteger(id) && text) found[id] = text
    }
    drafts.value = found
    loadedFor.value = userId
  }

  function get(conversationId: number) {
    load()
    return drafts.value[conversationId] ?? ''
  }

  function set(conversationId: number, text: string) {
    if (!text.trim()) {
      clear(conversationId)
      return
    }
    drafts.value = { ...drafts.value, [conversationId]: text }
    try {
      storage()?.setItem(keyOf(conversationId), text)
    } catch {
      // Storage full: the draft still lives until the page reloads
    }
  }

  function clear(conversationId: number) {
    if (conversationId in drafts.value) {
      const { [conversationId]: _removed, ...rest } = drafts.value
      drafts.value = rest
    }
    storage()?.removeItem(keyOf(conversationId))
  }

  /** On sign-out: every chat draft in this browser goes, whoever wrote it. */
  function clearAll() {
    const store = storage()
    if (store) {
      const keys: string[] = []
      for (let index = 0; index < store.length; index++) {
        const key = store.key(index)
        if (key?.startsWith(PREFIX)) keys.push(key)
      }
      keys.forEach(key => store.removeItem(key))
    }
    drafts.value = {}
    loadedFor.value = null
  }

  return { drafts, load, get, set, clear, clearAll }
}
