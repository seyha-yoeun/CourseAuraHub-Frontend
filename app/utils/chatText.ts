// Message text helpers: clickable links and big emoji-only messages. Rendering stays text-only (no v-html).

export type ChatTextToken =
  | { kind: 'text', value: string }
  | { kind: 'link', value: string, href: string }

const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi
// Punctuation that ends a sentence rather than the link
const TRAILING = '.,:;!?\'")]}>'

/** Splits a message into text and http(s) links, so links can be rendered as anchors without v-html. */
export function tokenize(body: string): ChatTextToken[] {
  const tokens: ChatTextToken[] = []
  let last = 0
  for (const match of body.matchAll(LINK)) {
    const start = match.index ?? 0
    let url = match[0]
    while (url.length && TRAILING.includes(url[url.length - 1]!)) {
      // Keep a closing bracket the link itself opened, as in Wikipedia's /Foo_(bar)
      if (url.endsWith(')') && count(url, '(') >= count(url, ')')) break
      url = url.slice(0, -1)
    }
    if (!url.includes('.') || url.length < 5) continue
    if (start > last) tokens.push({ kind: 'text', value: body.slice(last, start) })
    tokens.push({ kind: 'link', value: url, href: url.toLowerCase().startsWith('www.') ? `https://${url}` : url })
    last = start + url.length
  }
  if (last < body.length) tokens.push({ kind: 'text', value: body.slice(last) })
  return tokens
}

function count(text: string, char: string) {
  return text.split(char).length - 1
}

const EMOJI_ONLY = /^[\p{Extended_Pictographic}\p{Emoji_Component}\p{Emoji_Modifier}\u200D\uFE0F\u20E3]+$/u
const EMOJI_GRAPHEME = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u
const PICTOGRAPHIC = /\p{Extended_Pictographic}/gu

/** How many emoji a message is made of when it is nothing but 1 to 3 emoji (shown big, without a bubble); 0 otherwise. */
export function bigEmojiCount(body: string | null | undefined): number {
  const text = (body ?? '').replace(/\s+/g, '')
  if (!text || text.length > 48 || !EMOJI_ONLY.test(text)) return 0
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const graphemes = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), part => part.segment)
    if (graphemes.length > 3 || graphemes.some(part => !EMOJI_GRAPHEME.test(part))) return 0
    return graphemes.length
  }
  const found = text.match(PICTOGRAPHIC)?.length ?? 0
  return found >= 1 && found <= 3 ? found : 0
}
