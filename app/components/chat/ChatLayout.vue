<template>
  <div class="flex h-[calc(100dvh-6rem)] min-h-115 overflow-hidden rounded-[18px] border border-white/10 bg-white/3 sm:h-[calc(100dvh-7rem)] lg:h-[calc(100dvh-8rem)] light:border-slate-200 light:bg-white">
    <aside
      class="w-full min-w-0 flex-col border-white/8 lg:flex lg:w-80 lg:shrink-0 lg:border-r light:border-slate-200"
      :class="threadOpen ? 'hidden' : 'flex'"
    >
      <ConversationList :active-id="activeId" @new="newOpen = true" @settings="settingsOpen = true" />
    </aside>
    <section class="min-w-0 flex-1 flex-col lg:flex" :class="threadOpen ? 'flex' : 'hidden'">
      <slot :open-new="openNew" />
    </section>

    <NewConversationModal
      :is-open="newOpen"
      :preset-course-slug="presetCourse"
      :start-mode="presetMode"
      @close="newOpen = false"
    />
    <ChatSettingsModal :is-open="settingsOpen" @close="settingsOpen = false" />
  </div>
</template>

<script setup lang="ts">
import ChatSettingsModal from '~/components/chat/ChatSettingsModal.vue'
import ConversationList from '~/components/chat/ConversationList.vue'
import NewConversationModal from '~/components/chat/NewConversationModal.vue'

/** Conversation list on the left, the open thread on the right; phones show one at a time. */
defineProps<{
  activeId?: number | null
  threadOpen?: boolean
}>()

const route = useRoute()
const newOpen = ref(false)
const settingsOpen = ref(false)
const presetCourse = ref<string | null>(null)
const presetMode = ref<'direct' | 'group' | 'course'>('direct')

function openNew(course: string | null = null, mode: 'direct' | 'group' | 'course' = 'direct') {
  presetCourse.value = course
  presetMode.value = mode
  newOpen.value = true
}

// /chat?new=group&course=slug opens the dialog straight away (from a course page's "Study groups")
onMounted(() => {
  const mode = route.query.new
  if (mode === 'direct' || mode === 'group' || mode === 'course') {
    openNew(typeof route.query.course === 'string' ? route.query.course : null, mode)
  }
})
</script>
