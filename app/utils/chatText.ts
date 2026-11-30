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
    // http(s) links need a host (localhost counts); www. ones need a dot after the www
    const valid = url.toLowerCase().startsWith('www.') ? url.slice(4).includes('.') : /^https?:\/\/[^/?#\s]+/i.test(url)
    if (!valid || url.length < 5) continue
    if (start > last) tokens.push({ kind: 'text', value: body.slice(last, start) })
    tokens.push({ kind: 'link', value: url, href: url.toLowerCase().startsWith('www.') ? `https://${url}` : url })
    last = start + url.length
  }
  if (last < body.length) tokens.push({ kind: 'text', value: body.slice(last) })
  return tokens
}

// ---- Formatting: ```code blocks```, `inline code`, **bold**, _italic_, ~~strike~~ ----

/** A piece of formatted text: what it says, and how it looks. */
export interface ChatInlineToken {
  value: string
  href?: string
  code?: boolean
  bold?: boolean
  italic?: boolean
  strike?: boolean
}

export type ChatBlock =
  | { kind: 'text', tokens: ChatInlineToken[] }
  | { kind: 'code', lang: string, code: string }

const FENCE = /```([\w+#.-]*)[ \t]*\n?([\s\S]*?)```/g
const INLINE_CODE = /`([^`\n]+)`/g
// Markers that open and close on the same line; _italic_ only between non-word characters, so snake_case stays
const EMPHASIS = /\*\*([^\n]+?)\*\*|~~([^\n]+?)~~|(?<![\p{L}\p{N}_])_([^_\n]+?)_(?![\p{L}\p{N}_])/gu

type Style = Pick<ChatInlineToken, 'bold' | 'italic' | 'strike'>

function emphasis(text: string, style: Style, out: ChatInlineToken[]) {
  let last = 0
  for (const match of text.matchAll(EMPHASIS)) {
    const start = match.index ?? 0
    if (start > last) links(text.slice(last, start), style, out)
    const [whole, bold, strike, italic] = match
    if (bold !== undefined) emphasis(bold, { ...style, bold: true }, out)
    else if (strike !== undefined) emphasis(strike, { ...style, strike: true }, out)
    else emphasis(italic ?? '', { ...style, italic: true }, out)
    last = start + whole.length
  }
  if (last < text.length) links(text.slice(last), style, out)
}

function links(text: string, style: Style, out: ChatInlineToken[]) {
  for (const token of tokenize(text)) {
    out.push(token.kind === 'link' ? { value: token.value, href: token.href, ...style } : { value: token.value, ...style })
  }
}

/** Inline formatting of one text block: code spans first (nothing inside them is formatted), then emphasis and links. */
export function formatInline(text: string): ChatInlineToken[] {
  const out: ChatInlineToken[] = []
  let last = 0
  for (const match of text.matchAll(INLINE_CODE)) {
    const start = match.index ?? 0
    if (start > last) emphasis(text.slice(last, start), {}, out)
    out.push({ value: match[1]!, code: true })
    last = start + match[0].length
  }
  if (last < text.length) emphasis(text.slice(last), {}, out)
  return out
}

/** A message as blocks: fenced code blocks, and text blocks with inline formatting between them. */
export function formatMessage(body: string): ChatBlock[] {
  const blocks: ChatBlock[] = []
  let last = 0
  const addText = (text: string) => {
    // Line breaks that only separate text from a code block aren't content
    const trimmed = text.replace(/^\n+|\n+$/g, '')
    if (trimmed) blocks.push({ kind: 'text', tokens: formatInline(trimmed) })
  }
  for (const match of body.matchAll(FENCE)) {
    const start = match.index ?? 0
    addText(body.slice(last, start))
    blocks.push({ kind: 'code', lang: match[1] ?? '', code: (match[2] ?? '').replace(/\n$/, '') })
    last = start + match[0].length
  }
  addText(body.slice(last))
  return blocks
}

/** The text without formatting marks, for previews (the backend does the same in ChatViews.preview). */
export function stripFormatting(body: string): string {
  return body
    .replace(/```[\w+#.-]*/g, '')
    .replace(/\*\*([^\n]+?)\*\*/g, '$1')
    .replace(/~~([^\n]+?)~~/g, '$1')
    .replace(/(?<![\p{L}\p{N}_])_([^_\n]+?)_(?![\p{L}\p{N}_])/gu, '$1')
    .replace(/`/g, '')
}

export interface ChatSnippetPart {
  text: string
  match: boolean
}

/**
 * A short piece of the text around the first match of `term`, split into matched and plain parts for highlighting
 * (case-insensitive; rendered as text, never as HTML).
 */
export function matchSnippet(body: string, term: string, radius = 48): ChatSnippetPart[] {
  const flat = body.replace(/\s+/g, ' ').trim()
  const needle = term.trim().toLowerCase()
  if (!needle) return [{ text: flat.slice(0, radius * 2), match: false }]
  const lower = flat.toLowerCase()
  const first = lower.indexOf(needle)
  const start = first > radius ? first - radius : 0
  const end = Math.min(flat.length, Math.max(first, 0) + needle.length + radius * 2)
  const piece = flat.slice(start, end)
  const parts: ChatSnippetPart[] = []
  const pieceLower = piece.toLowerCase()
  let at = 0
  while (at < piece.length) {
    const found = pieceLower.indexOf(needle, at)
    if (found < 0) {
      parts.push({ text: piece.slice(at), match: false })
      break
    }
    if (found > at) parts.push({ text: piece.slice(at, found), match: false })
    parts.push({ text: piece.slice(found, found + needle.length), match: true })
    at = found + needle.length
  }
  if (start > 0) parts.unshift({ text: '…', match: false })
  if (end < flat.length) parts.push({ text: '…', match: false })
  return parts
}

function count(text: string, char: string) {
  return text.split(char).length - 1
}

// Emoji_Component already covers the joiner (U+200D), variation selector (U+FE0F), keycap (U+20E3) and skin tones
const EMOJI_ONLY = /^[\p{Extended_Pictographic}\p{Emoji_Component}]+$/u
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
