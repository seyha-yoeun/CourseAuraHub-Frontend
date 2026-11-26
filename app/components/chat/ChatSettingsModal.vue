<template>
  <ChatDialog :is-open="isOpen" :title="t('Chat settings')" @close="$emit('close')">
    <div v-if="loading" class="flex flex-col gap-3">
      <div class="h-10 animate-pulse rounded-[10px] bg-white/5 light:bg-slate-100" />
      <div class="h-24 animate-pulse rounded-[10px] bg-white/5 light:bg-slate-100" />
    </div>
    <p v-else-if="error" class="py-6 text-center text-[13px] text-white/45 light:text-slate-500">{{ error }}</p>

    <template v-else>
      <fieldset :disabled="saving">
        <legend :class="labelClass">{{ t('Who can start a direct conversation with me') }}</legend>
        <div class="flex flex-col gap-2">
          <label
            v-for="option in policyOptions"
            :key="option.value"
            class="flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors"
            :class="policy === option.value
              ? 'border-brand-500/50 bg-brand-500/10 light:border-brand-400 light:bg-brand-50'
              : 'border-white/10 bg-white/3 hover:bg-white/6 light:border-slate-200 light:bg-white light:hover:bg-slate-50'"
          >
            <input
              type="radio"
              name="chat-dm-policy"
              class="mt-0.5 size-4 accent-brand-500"
              :value="option.value"
              :checked="policy === option.value"
              @change="savePolicy(option.value)"
            >
            <span>
              <span class="block text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ option.label }}</span>
              <span class="mt-0.5 block text-xs text-white/50 light:text-slate-500">{{ option.hint }}</span>
            </span>
          </label>
        </div>
        <p class="mt-2 text-xs text-white/45 light:text-slate-500">{{ t('Instructors of your courses can always message you.') }}</p>
      </fieldset>

      <div class="mt-5 flex items-start gap-3 rounded-xl border border-white/10 bg-white/3 px-3.5 py-3 light:border-slate-200 light:bg-white">
        <span class="min-w-0 flex-1">
          <span :id="presenceLabelId" class="block text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ t(`Show when I'm active`) }}</span>
          <span class="mt-0.5 block text-xs text-white/50 light:text-slate-500">{{ t('People you have direct conversations with see a green dot while you are online, and when you were last active.') }}</span>
        </span>
        <AppSwitch :model-value="showPresence" :aria-labelledby="presenceLabelId" :disabled="saving" class="mt-0.5" @update:model-value="savePresence" />
      </div>

      <section class="mt-6">
        <h4 class="mb-2 text-xs font-bold tracking-wide text-white/50 uppercase light:text-slate-500">{{ t('Blocked people') }}</h4>
        <p v-if="!blocked.length" class="text-[13px] text-white/45 light:text-slate-500">{{ t(`You haven't blocked anyone.`) }}</p>
        <ul v-else class="flex flex-col gap-1">
          <li v-for="item in blocked" :key="item.user.id ?? item.user.name" class="flex items-center gap-3 rounded-xl px-2 py-2">
            <ChatAvatar :person="item.user" size="sm" />
            <span class="flex-1 truncate text-[13px] text-slate-100 light:text-slate-900">{{ item.user.name }}</span>
            <button type="button" :class="neutralAction" :disabled="busyId === item.user.id" @click="unblock(item.user.id)">{{ t('Unblock') }}</button>
          </li>
        </ul>
      </section>
    </template>
  </ChatDialog>
</template>

<script setup lang="ts">
import type { ChatBlockedUser, DirectMessagePolicy } from '~/types/chat'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import ChatDialog from '~/components/chat/ChatDialog.vue'
import AppSwitch from '~/components/shared/AppSwitch.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { labelClass, neutralAction } from '~/utils/ui'

/** Who may message me, and the people I blocked. */
const props = defineProps<{
  isOpen: boolean
}>()

defineEmits<{
  (e: 'close'): void
}>()

const { t } = useT()
const toast = useAppToast()
const api = useChatApi()

const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const policy = ref<DirectMessagePolicy>('course_members')
const showPresence = ref(true)
const presenceLabelId = `chat-presence-${useId()}`
const blocked = ref<ChatBlockedUser[]>([])
const busyId = ref<string | null>(null)

const policyOptions = computed<{ value: DirectMessagePolicy, label: string, hint: string }[]>(() => [
  { value: 'course_members', label: t('Anyone who shares a course with me'), hint: t('Classmates and instructors can start a conversation.') },
  { value: 'staff_only', label: t('Only instructors of my courses'), hint: t('Classmates can still reach you in course chats and groups.') },
  { value: 'nobody', label: t('Nobody (instructors still can)'), hint: t('Only instructors of your courses can start a conversation.') },
])

async function load() {
  loading.value = true
  error.value = null
  try {
    const [settings, blocks] = await Promise.all([api.settings(), api.blocks()])
    policy.value = settings.directMessages
    showPresence.value = settings.showPresence
    blocked.value = blocks
  } catch (err) {
    error.value = getErrorMessage(err, t('Unable to load chat settings'))
  } finally {
    loading.value = false
  }
}

async function savePolicy(value: DirectMessagePolicy) {
  if (value === policy.value) return
  const previous = policy.value
  policy.value = value
  saving.value = true
  try {
    policy.value = (await api.saveSettings({ directMessages: value })).directMessages
    toast.success(t('Settings saved'))
  } catch (err) {
    policy.value = previous
    toast.error(t('Not saved'), getErrorMessage(err, t('Unable to save chat settings')))
  } finally {
    saving.value = false
  }
}

async function savePresence(value: boolean) {
  const previous = showPresence.value
  showPresence.value = value
  saving.value = true
  try {
    showPresence.value = (await api.saveSettings({ directMessages: policy.value, showPresence: value })).showPresence
    toast.success(t('Settings saved'))
  } catch (err) {
    showPresence.value = previous
    toast.error(t('Not saved'), getErrorMessage(err, t('Unable to save chat settings')))
  } finally {
    saving.value = false
  }
}

async function unblock(userId: string | null) {
  if (!userId) return
  busyId.value = userId
  try {
    await api.unblock(userId)
    blocked.value = blocked.value.filter(item => item.user.id !== userId)
  } catch (err) {
    toast.error(t('Not unblocked'), getErrorMessage(err, t('Unable to unblock')))
  } finally {
    busyId.value = null
  }
}

watch(() => props.isOpen, (open) => {
  if (open) load()
}, { immediate: true })
</script>
