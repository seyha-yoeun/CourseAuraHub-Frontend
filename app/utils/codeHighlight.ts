// A small syntax highlighter for code blocks in chat: comments, strings, numbers, keywords, function names and
// HTML tags. Good enough to make shared code readable; it returns tokens (text + kind), never HTML.

export type CodeTokenKind = 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'func' | 'tag'

export interface CodeToken {
  text: string
  kind: CodeTokenKind
}

const C_LIKE_KEYWORDS = [
  'abstract', 'as', 'async', 'await', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const', 'continue',
  'default', 'delete', 'do', 'double', 'else', 'enum', 'export', 'extends', 'false', 'final', 'finally', 'float', 'for',
  'from', 'function', 'if', 'implements', 'import', 'in', 'instanceof', 'int', 'interface', 'let', 'long', 'new', 'null',
  'of', 'package', 'private', 'protected', 'public', 'record', 'return', 'short', 'static', 'super', 'switch', 'this',
  'throw', 'throws', 'true', 'try', 'type', 'typeof', 'undefined', 'var', 'void', 'while', 'yield', 'String', 'struct',
]
const PYTHON_KEYWORDS = [
  'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'False',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'None', 'nonlocal', 'not', 'or', 'pass',
  'print', 'raise', 'return', 'self', 'True', 'try', 'while', 'with', 'yield',
]
const SQL_KEYWORDS = [
  'add', 'alter', 'and', 'as', 'asc', 'between', 'by', 'case', 'create', 'delete', 'desc', 'distinct', 'drop', 'else',
  'end', 'exists', 'foreign', 'from', 'group', 'having', 'in', 'index', 'inner', 'insert', 'into', 'is', 'join', 'key',
  'left', 'like', 'limit', 'not', 'null', 'on', 'or', 'order', 'outer', 'primary', 'references', 'right', 'select', 'set',
  'table', 'then', 'union', 'update', 'values', 'when', 'where', 'with',
]

type Family = 'c' | 'python' | 'sql' | 'markup' | 'plain'

function familyOf(lang: string): Family {
  const name = lang.toLowerCase()
  if (['py', 'python', 'sh', 'bash', 'shell', 'zsh', 'yaml', 'yml', 'rb', 'ruby', 'r'].includes(name)) return 'python'
  if (['sql', 'psql', 'mysql', 'postgres', 'postgresql', 'sqlite'].includes(name)) return 'sql'
  if (['html', 'xml', 'vue', 'svg'].includes(name)) return 'markup'
  if (['txt', 'text', 'plain', 'output', 'log'].includes(name)) return 'plain'
  // JavaScript, TypeScript, Java, C, C#, C++, Go, Kotlin, Swift, PHP, Rust, CSS and unnamed blocks
  return 'c'
}

const PATTERNS: Record<Family, RegExp> = {
  c: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)/g,
  python: /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w]*)(?=\s*\()|([A-Za-z_][\w]*)/g,
  sql: /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\n]|'')*'|"(?:[^"\n])*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w]*)(?=\s*\()|([A-Za-z_][\w]*)/g,
  markup: /(<!--[\s\S]*?-->)|("(?:[^"\n])*"|'(?:[^'\n])*')|(\b\d+(?:\.\d+)?\b)|(<\/?[A-Za-z][\w:-]*|\/?>)|([A-Za-z_][\w-]*)/g,
  plain: /$^/g,
}

const KEYWORDS: Record<Family, Set<string>> = {
  c: new Set(C_LIKE_KEYWORDS),
  python: new Set(PYTHON_KEYWORDS),
  sql: new Set(SQL_KEYWORDS),
  markup: new Set(),
  plain: new Set(),
}

/** Splits code into coloured tokens for the language named after the opening ``` (any unknown name is C-like). */
export function highlight(code: string, lang = ''): CodeToken[] {
  const family = familyOf(lang)
  if (family === 'plain') return [{ text: code, kind: 'plain' }]
  const pattern = new RegExp(PATTERNS[family].source, 'g')
  const keywords = KEYWORDS[family]
  const tokens: CodeToken[] = []
  let last = 0
  for (const match of code.matchAll(pattern)) {
    const start = match.index ?? 0
    if (start > last) tokens.push({ text: code.slice(last, start), kind: 'plain' })
    const [text, comment, string, number, fourth, word] = match
    let kind: CodeTokenKind = 'plain'
    if (comment) kind = 'comment'
    else if (string) kind = 'string'
    else if (number) kind = 'number'
    else if (fourth) kind = family === 'markup' ? 'tag' : keywords.has(family === 'sql' ? fourth.toLowerCase() : fourth) ? 'keyword' : 'func'
    else if (word) {
      const name = family === 'sql' ? word.toLowerCase() : word
      kind = keywords.has(name) ? 'keyword' : 'plain'
    }
    tokens.push({ text, kind })
    last = start + text.length
  }
  if (last < code.length) tokens.push({ text: code.slice(last), kind: 'plain' })
  return tokens
}
