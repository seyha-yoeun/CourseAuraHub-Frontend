<template>
  <ChatDialog :is-open="isOpen" :title="t('New conversation')" :description="t('Chat with people who share a course with you.')" wide fixed-height @close="$emit('close')">
    <div v-if="coursesLoading" class="flex flex-col gap-3">
      <div class="h-10 animate-pulse rounded-[10px] bg-white/5 light:bg-slate-100" />
      <div class="h-10 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
    </div>
    <p v-else-if="!courseOptions.length" class="py-6 text-center text-[13px] text-white/45 light:text-slate-500">
      {{ t('Enroll in a course to chat with its learners and instructor.') }}
    </p>

    <template v-else>
      <!-- Pinned: the course and the tabs stay put while the panel below changes and scrolls -->
      <div class="shrink-0">
        <label :class="labelClass" for="chat-course">{{ t('Course') }}</label>
        <AppDropdown
          id="chat-course"
          :model-value="courseSlug"
          :options="courseOptions"
          :aria-label="t('Course')"
          size="sm"
          @update:model-value="courseSlug = String($event)"
        />

        <div
          class="relative mt-4 grid grid-cols-3 rounded-xl border border-white/10 bg-white/4 p-1 light:border-slate-200 light:bg-slate-100"
          role="tablist"
          :aria-label="t('New conversation')"
          @keydown.right.prevent="step(1)"
          @keydown.left.prevent="step(-1)"
        >
          <!-- One indicator that slides between tabs, instead of each tab snapping its own background -->
          <span
            class="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-brand-500 shadow-[0_4px_14px_-4px_rgba(16,185,129,0.55)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
            :style="{ width: 'calc((100% - 0.5rem) / 3)', transform: `translateX(${tabIndex * 100}%)` }"
            aria-hidden="true"
          />
          <button
            v-for="tab in tabs"
            :id="`chat-tab-${tab.value}`"
            :key="tab.value"
            :ref="(el) => { tabRefs[tab.value] = el as HTMLButtonElement | null }"
            type="button"
            role="tab"
            :aria-selected="mode === tab.value"
            :aria-controls="`chat-panel-${tab.value}`"
            :tabindex="mode === tab.value ? 0 : -1"
            class="relative z-1 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.75 text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60"
            :class="mode === tab.value ? 'text-white' : 'text-white/60 hover:text-white light:text-slate-600 light:hover:text-slate-900'"
            @click="select(tab.value)"
          >
            <component :is="tab.icon" :size="14" class="shrink-0" /> <span class="truncate">{{ t(tab.label) }}</span>
          </button>
        </div>
      </div>

      <div class="relative mt-4 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        <Transition
          mode="out-in"
          :enter-active-class="panelActive"
          :leave-active-class="panelActive"
          :enter-from-class="direction > 0 ? 'opacity-0 translate-x-4' : 'opacity-0 -translate-x-4'"
          :leave-to-class="direction > 0 ? 'opacity-0 -translate-x-4' : 'opacity-0 translate-x-4'"
        >
          <div v-if="mode === 'course'" id="chat-panel-course" key="course" role="tabpanel" aria-labelledby="chat-tab-course">
            <div class="relative overflow-hidden rounded-2xl border border-white/10 bg-linear-to-br from-blue-500/12 via-white/3 to-brand-500/10 p-5 text-center light:border-slate-200 light:from-blue-50 light:via-white light:to-brand-50">
              <ChatAvatar type="course" size="lg" class="mx-auto ring-4 ring-blue-400/15" />
              <p class="mt-3 text-[15px] font-bold text-slate-50 light:text-slate-900">{{ courseTitle }}</p>
              <p class="mx-auto mt-1 max-w-sm text-[13px] text-white/60 light:text-slate-600">{{ t('Every learner and the instructor of this course can read and write in its chat.') }}</p>
              <ul class="mx-auto mt-4 flex max-w-sm flex-col gap-1.5 text-left text-xs text-white/60 light:text-slate-600">
                <li v-for="point in coursePoints" :key="point" class="flex items-start gap-2">
                  <Check :size="14" class="mt-px shrink-0 text-brand-300 light:text-brand-600" /> {{ t(point) }}
                </li>
              </ul>
              <button type="button" :class="primaryButton" class="mt-5 w-full rounded-full! sm:w-auto" :disabled="busy" @click="openCourseChat">
                <Loader2 v-if="busy" :size="15" class="animate-spin" /><BookOpen v-else :size="15" /> {{ t('Open course chat') }}
              </button>
            </div>
          </div>

          <div v-else-if="mode === 'direct'" id="chat-panel-direct" key="direct" role="tabpanel" aria-labelledby="chat-tab-direct">
            <MembersPicker v-if="courseSlug" :course-slug="courseSlug" :action-label="t('Message')" :busy-id="busyId" @pick="startDirect" />
          </div>

          <form v-else id="chat-panel-group" key="group" role="tabpanel" aria-labelledby="chat-tab-group" class="flex flex-col gap-3" @submit.prevent="createGroup">
            <!-- How the group will look in the list, as you type -->
            <div class="flex items-center gap-3 rounded-2xl border border-white/10 bg-linear-to-br from-violet-500/12 via-white/3 to-brand-500/10 p-3 light:border-slate-200 light:from-violet-50 light:via-white light:to-brand-50" aria-hidden="true">
              <ChatAvatar type="group" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-[14px] font-bold" :class="groupTitle.trim() ? 'text-slate-50 light:text-slate-900' : 'text-white/35 light:text-slate-400'">
                  {{ groupTitle.trim() || t('Your group name') }}
                </p>
                <p class="truncate text-xs text-white/50 light:text-slate-500">
                  {{ courseTitle }} · {{ t('{count} invited', { count: inviteIds.length }) }}
                </p>
              </div>
            </div>
            <div>
              <label :class="labelClass" for="group-title">{{ t('Group name') }}</label>
              <input id="group-title" v-model="groupTitle" type="text" maxlength="80" required :class="inputClass" :placeholder="t('e.g. Weekend study group')">
            </div>
            <div>
              <label :class="labelClass" for="group-description">{{ t('Description (optional)') }}</label>
              <textarea id="group-description" v-model="groupDescription" rows="2" maxlength="500" :class="inputClass" />
            </div>
            <AppSwitch v-model="allowMemberInvites" :label="t('Members can invite others')" />
            <div>
              <p :class="labelClass">{{ t('Invite people ({count}/20)', { count: inviteIds.length }) }}</p>
              <p class="mb-2 text-xs text-white/45 light:text-slate-500">{{ t('They join when they accept your invite.') }}</p>
              <MembersPicker v-if="courseSlug" v-model:selected-ids="inviteIds" :course-slug="courseSlug" multiple :max="20" />
            </div>
          </form>
        </Transition>
      </div>
    </template>

    <!-- Always there, so switching tabs never adds or removes a footer -->
    <template #footer>
      <button type="button" :class="neutralAction" class="px-4! py-2!" @click="$emit('close')">{{ mode === 'group' ? t('Cancel') : t('Close') }}</button>
      <Transition
        enter-active-class="transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none"
        leave-active-class="transition-[opacity,transform] duration-150 ease-in motion-reduce:transition-none"
        enter-from-class="opacity-0 scale-95"
        leave-to-class="opacity-0 scale-95"
      >
        <button v-if="mode === 'group' && courseOptions.length" type="button" :class="primaryButton" :disabled="busy || !groupTitle.trim()" @click="createGroup">
          <Loader2 v-if="busy" :size="15" class="animate-spin" /> {{ t('Create group') }}
        </button>
      </Transition>
    </template>
  </ChatDialog>
</template>

<script setup lang="ts">
import { BookOpen, Check, Loader2, MessageCircle, Users } from 'lucide-vue-next'
import type { InstructorCourse, MyCourse } from '~/types'
import type { ChatPerson } from '~/types/chat'
import AppDropdown from '~/components/shared/AppDropdown.vue'
import AppSwitch from '~/components/shared/AppSwitch.vue'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import ChatDialog from '~/components/chat/ChatDialog.vue'
import MembersPicker from '~/components/chat/MembersPicker.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useAuthStore } from '~/composables/useAuth'
import { useChat } from '~/composables/useChat'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { inputClass, labelClass, neutralAction, primaryButton } from '~/utils/ui'

type Mode = 'direct' | 'group' | 'course'

/** Start a direct conversation, create a study group, or open a course's chat. */
const props = withDefaults(defineProps<{
  isOpen: boolean
  presetCourseSlug?: string | null
  startMode?: Mode
}>(), {
  presetCourseSlug: null,
  startMode: 'direct',
})

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useT()
const toast = useAppToast()
const auth = useAuthStore()
const chat = useChat()
const api = useChatApi()

const tabs: { value: Mode, label: string, icon: typeof MessageCircle }[] = [
  { value: 'direct', label: 'Message someone', icon: MessageCircle },
  { value: 'group', label: 'New group', icon: Users },
  { value: 'course', label: 'Course chat', icon: BookOpen },
]

const courses = ref<{ slug: string, title: string }[]>([])
const coursesLoading = ref(false)
const courseSlug = ref('')
const mode = ref<Mode>(props.startMode)
const busy = ref(false)
const busyId = ref<string | null>(null)
const groupTitle = ref('')
const groupDescription = ref('')
const allowMemberInvites = ref(false)
const inviteIds = ref<string[]>([])

const courseOptions = computed(() => courses.value.map(course => ({ value: course.slug, label: course.title })))
const courseTitle = computed(() => courses.value.find(course => course.slug === courseSlug.value)?.title ?? '')
const coursePoints = [
  'Ask questions and help each other',
  'Quiet by default: course chats send no notifications',
  'Instructors can hide messages that break the rules',
]

// Which way the panel slides: forward when moving right through the tabs, back when moving left
const tabIndex = computed(() => Math.max(0, tabs.findIndex(tab => tab.value === mode.value)))
const direction = ref(1)
const tabRefs: Partial<Record<Mode, HTMLButtonElement | null>> = {}
const panelActive = 'transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none'

function select(value: Mode) {
  const next = tabs.findIndex(tab => tab.value === value)
  if (next === tabIndex.value) return
  direction.value = next > tabIndex.value ? 1 : -1
  mode.value = value
}

/** Arrow keys move between tabs, as in any tab list. */
function step(delta: number) {
  const next = tabs[(tabIndex.value + delta + tabs.length) % tabs.length]!
  select(next.value)
  nextTick(() => tabRefs[next.value]?.focus())
}

/** Courses I can chat in: the ones I'm enrolled in, plus the ones I teach. */
async function loadCourses() {
  coursesLoading.value = true
  const found = new Map<string, string>()
  const [enrolled, teaching] = await Promise.all([
    $fetch<MyCourse[]>('/api/me/courses').catch(() => [] as MyCourse[]),
    auth.isStaff ? $fetch<InstructorCourse[]>('/api/instructor/courses').catch(() => [] as InstructorCourse[]) : Promise.resolve([] as InstructorCourse[]),
  ])
  teaching.forEach(item => found.set(item.course.slug, item.course.title))
  enrolled.forEach(item => found.set(item.slug, item.title))
  courses.value = [...found].map(([slug, title]) => ({ slug, title })).sort((a, b) => a.title.localeCompare(b.title))
  if (props.presetCourseSlug && !found.has(props.presetCourseSlug)) {
    courses.value.unshift({ slug: props.presetCourseSlug, title: props.presetCourseSlug })
  }
  courseSlug.value = props.presetCourseSlug ?? courses.value[0]?.slug ?? ''
  coursesLoading.value = false
}

async function startDirect(person: ChatPerson) {
  if (!person.id) return
  busyId.value = person.id
  try {
    const conversation = await api.openDirect(person.id)
    chat.upsertConversation(conversation)
    emit('close')
    await navigateTo(`/chat/${conversation.id}`)
  } catch (err) {
    toast.error(t('Unable to start the conversation'), getErrorMessage(err, t(`You can't message this person right now.`)))
  } finally {
    busyId.value = null
  }
}

async function openCourseChat() {
  if (!courseSlug.value) return
  busy.value = true
  try {
    const conversation = await api.courseChannel(courseSlug.value)
    chat.upsertConversation(conversation)
    emit('close')
    await navigateTo(`/chat/${conversation.id}`)
  } catch (err) {
    toast.error(t('Unable to open the course chat'), getErrorMessage(err, t('Try again in a moment')))
  } finally {
    busy.value = false
  }
}

async function createGroup() {
  if (!courseSlug.value || !groupTitle.value.trim()) return
  busy.value = true
  try {
    const created = await api.createGroup(courseSlug.value, {
      title: groupTitle.value.trim(),
      description: groupDescription.value.trim() || undefined,
      allowMemberInvites: allowMemberInvites.value,
      inviteUserIds: inviteIds.value,
    })
    chat.upsertConversation(created.conversation)
    const invited = created.invites.filter(result => result.status === 'invited').length
    const skipped = created.invites.length - invited
    toast.success(t('Group created'), skipped
      ? t('{invited} invited, {skipped} could not be invited', { invited, skipped })
      : t('{invited} invited', { invited }))
    emit('close')
    await navigateTo(`/chat/${created.conversation.id}`)
  } catch (err) {
    toast.error(t('Group not created'), getErrorMessage(err, t('Unable to create the group')))
  } finally {
    busy.value = false
  }
}

watch(() => props.isOpen, (open) => {
  if (!open) return
  mode.value = props.startMode
  groupTitle.value = ''
  groupDescription.value = ''
  allowMemberInvites.value = false
  inviteIds.value = []
  loadCourses()
}, { immediate: true })
</script>
