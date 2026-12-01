<template>
  <div class="max-w-full overflow-hidden rounded-xl border not-italic" :class="dark ? 'border-black/25 bg-black/35' : 'border-white/10 bg-[#0b120f] light:border-slate-200 light:bg-slate-50'">
    <div class="flex items-center justify-between gap-2 px-3 pt-1.5 pb-1 text-[10.5px] font-semibold tracking-wide uppercase" :class="dark ? 'text-white/55' : 'text-white/45 light:text-slate-400'">
      <span>{{ lang || t('Code') }}</span>
      <button
        type="button"
        data-no-pull
        class="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 normal-case transition-colors"
        :class="dark ? 'hover:bg-white/10 hover:text-white' : 'hover:bg-white/8 hover:text-white light:hover:bg-slate-200 light:hover:text-slate-700'"
        :aria-label="t('Copy code')"
        @click.stop="copy"
      >
        <Check v-if="copied" :size="12" /><Copy v-else :size="12" />
        {{ copied ? t('Copied') : t('Copy') }}
      </button>
    </div>
    <pre class="overflow-x-auto px-3 pb-2.5 font-mono text-[12px] leading-relaxed whitespace-pre select-text"><code><span v-for="(token, index) in tokens" :key="index" :class="colour(token.kind)">{{ token.text }}</span></code></pre>
  </div>
</template>

<script setup lang="ts">
import { Check, Copy } from 'lucide-vue-next'
import { highlight, type CodeTokenKind } from '~/utils/codeHighlight'

/** A fenced code block in a message: monospace, coloured, scrolls sideways, with a copy button. */
const props = withDefaults(defineProps<{
  code: string
  lang?: string
  // Inside my green bubble: always the dark palette, whatever the theme
  dark?: boolean
}>(), {
  lang: '',
  dark: false,
})

const { t } = useT()
const copied = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | null = null

const tokens = computed(() => highlight(props.code, props.lang))

const DARK: Record<CodeTokenKind, string> = {
  plain: 'text-slate-100',
  keyword: 'text-violet-300',
  string: 'text-amber-200',
  comment: 'text-white/40 italic',
  number: 'text-sky-300',
  func: 'text-brand-300',
  tag: 'text-rose-300',
}

const THEMED: Record<CodeTokenKind, string> = {
  plain: 'text-slate-100 light:text-slate-800',
  keyword: 'text-violet-300 light:text-violet-700',
  string: 'text-amber-200 light:text-amber-700',
  comment: 'text-white/40 italic light:text-slate-400',
  number: 'text-sky-300 light:text-sky-700',
  func: 'text-brand-300 light:text-brand-700',
  tag: 'text-rose-300 light:text-rose-600',
}

function colour(kind: CodeTokenKind) {
  return (props.dark ? DARK : THEMED)[kind]
}

async function copy() {
  try {
    await navigator.clipboard.writeText(props.code)
    copied.value = true
    if (resetTimer) clearTimeout(resetTimer)
    resetTimer = setTimeout(() => { copied.value = false }, 1600)
  } catch {
    // Clipboard blocked: the code can still be selected by hand
  }
}

onBeforeUnmount(() => {
  if (resetTimer) clearTimeout(resetTimer)
})
</script>
