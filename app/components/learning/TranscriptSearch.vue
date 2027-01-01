<template>
  <div class="mb-4">
    <form role="search" class="flex items-center gap-2" @submit.prevent="search">
      <div class="relative min-w-0 flex-1">
        <input
          v-model="query"
          type="text"
          enterkeyhint="search"
          maxlength="100"
          :class="inputClass"
          class="pr-9!"
          :placeholder="t('Search what is said in the videos')"
          :aria-label="t('Search what is said in the videos')"
        >
        <button v-if="query || result" type="button" class="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center text-white/45 hover:text-white light:text-slate-500 light:hover:text-slate-900" :aria-label="t('Clear search')" @click="clear">
          <X :size="14" />
        </button>
      </div>
      <button type="submit" :class="neutralAction" :disabled="loading || query.trim().length < 2">{{ t('Search') }}</button>
    </form>

    <div aria-live="polite">
      <div v-if="loading" class="mt-3 h-20 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
      <p v-else-if="failed" class="mt-3 px-1 text-xs text-rose-300 light:text-rose-700">{{ failed }}</p>
      <template v-else-if="result">
        <p v-if="!result.matches.length" class="mt-3 px-1 text-xs text-white/50 light:text-slate-500">
          {{ result.lessonsSearched ? t('Nothing found in the videos you can watch. Try fewer words.') : t('The videos you can watch have no searchable transcript yet.') }}
        </p>
        <ul v-else class="m-0 mt-3 flex max-h-96 list-none flex-col gap-1 overflow-y-auto p-0">
          <li v-for="match in result.matches" :key="`${match.lessonId}-${match.language}-${match.startSeconds}`">
            <button type="button" class="w-full cursor-pointer rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/5 light:hover:bg-slate-100" @click="$emit('select', match)">
              <span class="flex items-center gap-2">
                <span class="min-w-0 flex-1 truncate text-xs font-semibold text-slate-100 light:text-slate-900" :title="match.sectionTitle">{{ match.lessonTitle }}</span>
                <span class="shrink-0 font-mono text-[11px] font-semibold text-brand-300 light:text-brand-700">{{ formatPosition(match.startSeconds) }}</span>
              </span>
              <span class="mt-0.5 block text-xs leading-relaxed text-white/60 light:text-slate-600">
                <template v-for="(part, index) in highlight(match.text)" :key="index">
                  <mark v-if="part.hit" class="rounded-sm bg-brand-500/30 text-white light:bg-brand-100 light:text-brand-900">{{ part.text }}</mark><template v-else>{{ part.text }}</template>
                </template>
              </span>
            </button>
          </li>
        </ul>
        <p v-if="result.hasMore" class="mt-2 px-1 text-[11px] text-white/45 light:text-slate-500">{{ t('Showing the first {count} matches. Add a word to narrow it down.', { count: result.matches.length }) }}</p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { X } from 'lucide-vue-next'
import type { TranscriptMatch, TranscriptSearchResult } from '~/types/video'
import { formatPosition } from '~/composables/useCurriculum'
import { useVideo } from '~/composables/useVideo'
import { getErrorMessage } from '~/utils/apiError'
import { inputClass, neutralAction } from '~/utils/ui'

/** Finds where something is said in a course's videos; the page jumps to the chosen moment. */
const props = defineProps<{ slug: string }>()
defineEmits<{ (e: 'select', match: TranscriptMatch): void }>()

const { t } = useT()
const { searchTranscripts } = useVideo()

const query = ref('')
const result = ref<TranscriptSearchResult | null>(null)
const loading = ref(false)
const failed = ref('')
// The words of the shown results, not of what is being typed
const words = ref<string[]>([])
let latest = 0

async function search() {
  const text = query.value.trim()
  if (text.length < 2) return
  const request = ++latest
  loading.value = true
  failed.value = ''
  try {
    const found = await searchTranscripts(props.slug, text)
    if (request !== latest) return
    words.value = text.toLowerCase().split(/\s+/)
    result.value = found
  } catch (err) {
    if (request === latest) failed.value = getErrorMessage(err, t('Unable to search the videos'))
  } finally {
    if (request === latest) loading.value = false
  }
}

function clear() {
  // Also drops a search still on its way
  latest++
  query.value = ''
  result.value = null
  failed.value = ''
  loading.value = false
}

watch(() => props.slug, clear)

/** The text in pieces, with the searched words marked. */
function highlight(text: string) {
  const pattern = [...words.value]
    .sort((a, b) => b.length - a.length)
    .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
  if (!pattern) return [{ text, hit: false }]
  return text.split(new RegExp(`(${pattern})`, 'gi'))
    .map((part, index) => ({ text: part, hit: index % 2 === 1 }))
    .filter(part => part.text)
}
</script>
