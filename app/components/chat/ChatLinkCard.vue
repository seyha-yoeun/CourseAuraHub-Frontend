<template>
  <NuxtLink
    :to="link.to"
    draggable="false"
    data-no-pull
    class="group/card mt-1.5 flex max-w-72 items-center gap-3 overflow-hidden rounded-xl border p-2 no-underline transition-colors"
    :class="dark ? 'border-black/20 bg-black/20 hover:bg-black/30' : 'border-white/10 bg-white/5 hover:bg-white/8 light:border-slate-200 light:bg-slate-50 light:hover:bg-slate-100'"
  >
    <span class="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg" :class="dark ? 'bg-black/25' : 'bg-white/8 light:bg-white'">
      <img v-if="card?.image" :src="card.image" alt="" class="size-full object-cover transition-transform duration-300 group-hover/card:scale-105 motion-reduce:transition-none" loading="lazy" draggable="false">
      <component :is="icon" v-else :size="20" :class="dark ? 'text-white/70' : 'text-brand-300 light:text-brand-600'" />
    </span>
    <span class="min-w-0 flex-1">
      <span class="block text-[10px] font-bold tracking-wide uppercase" :class="dark ? 'text-white/60' : 'text-brand-300 light:text-brand-700'">{{ kindLabel }}</span>
      <span v-if="card" class="line-clamp-2 text-[13px] leading-snug font-bold" :class="dark ? 'text-white' : 'text-slate-100 light:text-slate-900'">{{ card.title }}</span>
      <span v-else-if="failed" class="block truncate text-[12px]" :class="dark ? 'text-white/70' : 'text-white/55 light:text-slate-500'">{{ link.to }}</span>
      <span v-else class="mt-1 block h-3 w-32 animate-pulse rounded-full" :class="dark ? 'bg-white/20' : 'bg-white/10 light:bg-slate-200'" />
      <span v-if="card?.meta" class="mt-0.5 block truncate text-[11px]" :class="dark ? 'text-white/65' : 'text-white/45 light:text-slate-500'">{{ card.meta }}</span>
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { BookOpen, PlayCircle, Route } from 'lucide-vue-next'
import type { Course } from '~/types'
import type { LearningPath } from '~/types/learningPath'
import { useCurriculum } from '~/composables/useCurriculum'
import type { ChatAppLink } from '~/utils/chatLinks'

/** A course, lesson or learning path a message links to, shown as a small card that opens it in the app. */
const props = withDefaults(defineProps<{
  link: ChatAppLink
  // Inside my green bubble
  dark?: boolean
}>(), {
  dark: false,
})

const { t } = useT()
const { fetchCurriculum } = useCurriculum()
const card = ref<Card | null>(null)
const failed = ref(false)

const icon = computed(() => props.link.kind === 'path' ? Route : props.link.kind === 'lesson' ? PlayCircle : BookOpen)
const kindLabel = computed(() => ({ course: t('Course'), lesson: t('Lesson'), path: t('Learning path') })[props.link.kind])

async function loadCard(link: ChatAppLink): Promise<Card> {
  if (link.kind === 'path') {
    const path = await $fetch<LearningPath>(`/api/learning-paths/${encodeURIComponent(link.slug)}`)
    return { title: path.title, image: path.thumbnail, meta: t('{count} courses', { count: path.courseCount }) }
  }
  const course = await $fetch<Course>(`/api/courses/${encodeURIComponent(link.slug)}`)
  const courseMeta = [course.instructor, t('{count} lessons', { count: course.totalLessons })].filter(Boolean).join(' · ')
  if (link.kind === 'course') return { title: course.title, image: course.thumbnail || null, meta: courseMeta }
  // A lesson: its title from the course outline, with the course under it
  const curriculum = await fetchCurriculum(link.slug).catch(() => null)
  const lesson = curriculum?.sections.flatMap(section => section.lessons).find(item => item.id === link.lessonId)
  return { title: lesson?.title ?? course.title, image: course.thumbnail || null, meta: course.title }
}

watch(() => props.link.to, (key) => {
  card.value = null
  failed.value = false
  if (!cache.has(key)) cache.set(key, loadCard(props.link))
  cache.get(key)!
    .then((loaded) => { if (props.link.to === key) card.value = loaded })
    .catch(() => {
      cache.delete(key)
      if (props.link.to === key) failed.value = true
    })
}, { immediate: true })
</script>

<script lang="ts">
interface Card {
  title: string
  image: string | null
  meta: string
}

// Module level (not per card), so the same course is loaded once however many messages link to it
const cache = new Map<string, Promise<Card>>()
</script>
