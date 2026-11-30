<template>
  <div class="flex w-64 max-w-full items-center gap-2.5 py-0.5" data-no-pull>
    <button
      type="button"
      class="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95"
      :class="dark ? 'bg-white text-brand-700' : 'bg-brand-500 text-white'"
      :aria-label="playing ? t('Pause') : t('Play voice message')"
      @click.stop="toggle"
    >
      <Pause v-if="playing" :size="16" fill="currentColor" /><Play v-else :size="16" fill="currentColor" class="translate-x-px" />
    </button>

    <div class="min-w-0 flex-1">
      <!-- The sound's shape; a click or drag moves through it -->
      <div
        ref="waveRef"
        class="flex h-7 cursor-pointer touch-none items-center gap-[2px]"
        role="slider"
        tabindex="0"
        :aria-label="t('Voice message position')"
        :aria-valuemin="0"
        :aria-valuemax="Math.round(total)"
        :aria-valuenow="Math.round(elapsed)"
        :aria-valuetext="`${clock(elapsed)} / ${clock(total)}`"
        @pointerdown.stop="startSeek"
        @keydown.left.prevent="skip(-5)"
        @keydown.right.prevent="skip(5)"
      >
        <span
          v-for="(peak, index) in peaks"
          :key="index"
          class="w-[3px] flex-1 rounded-full transition-colors"
          :class="index / peaks.length < progress
            ? (dark ? 'bg-white' : 'bg-brand-400 light:bg-brand-600')
            : (dark ? 'bg-white/35' : 'bg-white/20 light:bg-slate-300')"
          :style="{ height: `${Math.max(12, peak * 100)}%` }"
        />
      </div>
      <p class="mt-0.5 text-[11px] tabular-nums" :class="dark ? 'text-white/75' : 'text-white/50 light:text-slate-500'">
        {{ playing || elapsed > 0 ? clock(elapsed) : clock(total) }}
      </p>
    </div>

    <button
      type="button"
      class="shrink-0 cursor-pointer rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors"
      :class="dark ? 'bg-black/20 text-white hover:bg-black/30' : 'bg-white/10 text-slate-200 hover:bg-white/15 light:bg-slate-200 light:text-slate-700'"
      :aria-label="t('Playback speed {speed}', { speed: `${speed}×` })"
      @click.stop="nextSpeed"
    >
      {{ speed }}×
    </button>
    <audio ref="audioRef" :src="src" preload="metadata" class="hidden" @timeupdate="onTime" @ended="onEnded" @pause="playing = false" @play="playing = true" @loadedmetadata="onTime" />
  </div>
</template>

<script setup lang="ts">
import { Pause, Play } from 'lucide-vue-next'

/** A voice message: play/pause, the sound's shape to seek in, the time and a 1× / 1.5× / 2× speed switch. */
const props = withDefaults(defineProps<{
  src: string
  // From the sender: browsers often can't tell how long a recording made in the browser is
  durationMs?: number | null
  // Inside my green bubble
  dark?: boolean
}>(), {
  durationMs: null,
  dark: false,
})

const { t } = useT()
const audioRef = ref<HTMLAudioElement | null>(null)
const waveRef = ref<HTMLElement | null>(null)
const playing = ref(false)
const elapsed = ref(0)
const speed = ref(1)
// Until the real shape is worked out: a gentle made-up one, the same for the same clip
const peaks = ref<number[]>(placeholderPeaks(props.src))

// What the browser reads from the file, when it can
const mediaDuration = ref(0)
const total = computed(() => props.durationMs ? props.durationMs / 1000 : mediaDuration.value)
const progress = computed(() => total.value ? Math.min(1, elapsed.value / total.value) : 0)

function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

async function toggle() {
  const audio = audioRef.value
  if (!audio) return
  if (!audio.paused) {
    audio.pause()
    return
  }
  if (playingNow && playingNow !== audio) playingNow.pause()
  playingNow = audio
  audio.playbackRate = speed.value
  await audio.play().catch(() => { playing.value = false })
}

function onTime() {
  elapsed.value = audioRef.value?.currentTime ?? 0
  const known = audioRef.value?.duration
  if (known && Number.isFinite(known)) mediaDuration.value = known
}

function onEnded() {
  playing.value = false
  elapsed.value = 0
  if (audioRef.value) audioRef.value.currentTime = 0
}

function nextSpeed() {
  speed.value = speed.value === 1 ? 1.5 : speed.value === 1.5 ? 2 : 1
  if (audioRef.value) audioRef.value.playbackRate = speed.value
}

function seekTo(clientX: number) {
  const audio = audioRef.value
  const box = waveRef.value?.getBoundingClientRect()
  if (!audio || !box || !total.value) return
  const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width))
  audio.currentTime = ratio * total.value
  elapsed.value = audio.currentTime
}

function skip(seconds: number) {
  const audio = audioRef.value
  if (!audio || !total.value) return
  audio.currentTime = Math.min(total.value, Math.max(0, audio.currentTime + seconds))
  elapsed.value = audio.currentTime
}

function startSeek(event: PointerEvent) {
  seekTo(event.clientX)
  const move = (next: PointerEvent) => seekTo(next.clientX)
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
}

function placeholderPeaks(seed: string) {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return Array.from({ length: BARS }, (_, index) => {
    hash = (hash * 1103515245 + 12345) | 0
    return 0.3 + 0.4 * Math.abs(Math.sin(index / 3)) * (0.6 + ((hash >>> 16) % 100) / 250)
  })
}

/** The loudest moment in each slice of the clip, from 0 to 1. */
async function measure(src: string) {
  if (typeof AudioContext === 'undefined') return
  try {
    const data = await (await fetch(src)).arrayBuffer()
    const context = new AudioContext()
    const decoded = await context.decodeAudioData(data).finally(() => context.close())
    const samples = decoded.getChannelData(0)
    const slice = Math.max(1, Math.floor(samples.length / BARS))
    const loudest: number[] = []
    for (let bar = 0; bar < BARS; bar++) {
      let peak = 0
      for (let index = bar * slice; index < Math.min(samples.length, (bar + 1) * slice); index++) {
        peak = Math.max(peak, Math.abs(samples[index] ?? 0))
      }
      loudest.push(peak)
    }
    const top = Math.max(...loudest, 0.01)
    if (src === props.src) peaks.value = loudest.map(peak => peak / top)
  } catch {
    // The storage didn't let us read it here: the made-up shape stays
  }
}

onMounted(() => measure(props.src))

onBeforeUnmount(() => {
  if (playingNow === audioRef.value) playingNow = null
  audioRef.value?.pause()
})
</script>

<script lang="ts">
// Only one voice message plays at a time, anywhere on the page
let playingNow: HTMLAudioElement | null = null
const BARS = 36
</script>
