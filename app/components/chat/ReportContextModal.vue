<template>
  <ChatDialog
    :is-open="reportId !== null"
    title="Reported message in context"
    description="The reported message with the ten messages before and after it. This view is recorded in the admin audit log."
    wide
    @close="$emit('close')"
  >
    <div v-if="loading" class="flex flex-col gap-2">
      <div v-for="n in 6" :key="n" class="h-10 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
    </div>
    <p v-else-if="error" class="py-6 text-center text-[13px] text-white/45 light:text-slate-500">{{ error }}</p>

    <template v-else-if="context">
      <p class="mb-3 text-xs text-white/50 light:text-slate-500">
        <span class="capitalize">{{ context.conversationType }}</span> conversation #{{ context.conversationId }}
        <template v-if="context.course"> · {{ context.course.title }}</template>
      </p>
      <ul class="flex flex-col gap-1.5">
        <li
          v-for="message in context.messages"
          :key="message.id"
          class="rounded-xl px-3 py-2"
          :class="message.id === context.messageId
            ? 'border border-rose-500/40 bg-rose-500/10 light:border-rose-200 light:bg-rose-50'
            : 'bg-white/3 light:bg-slate-50'"
        >
          <p v-if="message.kind === 'system'" class="text-center text-[11px] text-white/40 light:text-slate-400">{{ message.body }}</p>
          <template v-else>
            <div class="flex items-center gap-2 text-[11px] text-white/45 light:text-slate-500">
              <span class="font-semibold text-white/70 light:text-slate-700">{{ message.sender?.name ?? 'Deleted user' }}</span>
              <span>{{ formatDateTime(message.createdAt) }}</span>
              <span v-if="message.id === context.messageId" class="font-semibold text-rose-300 light:text-rose-600">Reported</span>
              <button
                v-if="message.sender?.id"
                type="button"
                class="ml-auto cursor-pointer font-semibold text-white/50 hover:text-rose-300 light:text-slate-500 light:hover:text-rose-600"
                @click="restricting = { id: message.sender.id, name: message.sender.name }"
              >Restrict chat</button>
            </div>
            <p class="mt-0.5 text-[13px] whitespace-pre-line text-slate-100 light:text-slate-900">
              <template v-if="message.deleted"><em>Deleted by the sender</em></template>
              <template v-else-if="message.hidden"><em>Hidden</em></template>
              <template v-else>{{ message.body || `${message.attachments.length} file(s)` }}</template>
            </p>
            <!-- What it said before each edit: an edit can't hide what was reported -->
            <ul v-if="editsOf(message.id).length" class="mt-1.5 flex flex-col gap-1 border-l-2 border-amber-400/40 pl-2.5">
              <li v-for="(previous, index) in editsOf(message.id)" :key="index" class="text-xs text-white/55 light:text-slate-600">
                <span class="font-semibold text-amber-300 light:text-amber-700">Before edit {{ formatDateTime(previous.editedAt) }}:</span>
                <span class="whitespace-pre-line"> {{ previous.body ?? '(files only)' }}</span>
              </li>
            </ul>
          </template>
        </li>
      </ul>
    </template>
  </ChatDialog>

  <PromptModal
    :is-open="restricting !== null"
    :title="`Restrict ${restricting?.name ?? ''}'s chat`"
    description="Until the date below they can read conversations but not send messages, start conversations or invite people."
    label="Reason"
    placeholder="Spam, harassment..."
    confirm-label="Restrict"
    tone="danger"
    required
    :maxlength="500"
    :loading="saving"
    :disabled="!until"
    @close="restricting = null"
    @confirm="restrict"
  >
    <label class="mt-4 mb-1.5 block text-xs font-semibold text-white/60 light:text-slate-600" for="restrict-until">Restricted until</label>
    <input id="restrict-until" v-model="until" type="datetime-local" :min="minUntil" :class="inputClass">
    <button type="button" class="mt-2 cursor-pointer text-xs font-semibold text-brand-300 hover:underline light:text-brand-700" :disabled="saving" @click="lift">
      Lift an existing restriction instead
    </button>
  </PromptModal>
</template>

<script setup lang="ts">
import type { ChatReportContext } from '~/types/chat'
import ChatDialog from '~/components/chat/ChatDialog.vue'
import PromptModal from '~/components/shared/PromptModal.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { formatDateTime, fromLocalInput, toLocalInput } from '~/utils/dateTime'
import { inputClass } from '~/utils/ui'

/** Admin-only: a reported chat message in its conversation, with a chat restriction for its author. */
const props = defineProps<{
  reportId: number | null
}>()

defineEmits<{
  (e: 'close'): void
}>()

const api = useChatApi()
const toast = useAppToast()
const context = ref<ChatReportContext | null>(null)

function editsOf(messageId: number) {
  return (context.value?.edits ?? []).filter(item => item.messageId === messageId)
}
const loading = ref(false)
const error = ref<string | null>(null)
const restricting = ref<{ id: string, name: string } | null>(null)
const until = ref('')
const saving = ref(false)

const minUntil = computed(() => toLocalInput(new Date(Date.now() + 60_000).toISOString()))

async function load(id: number) {
  loading.value = true
  error.value = null
  context.value = null
  try {
    context.value = await api.reportContext(id)
  } catch (err) {
    error.value = getErrorMessage(err, 'Unable to load the reported conversation')
  } finally {
    loading.value = false
  }
}

async function restrict(reason: string) {
  const person = restricting.value
  const iso = fromLocalInput(until.value)
  if (!person || !iso) return
  saving.value = true
  try {
    await api.restrict(person.id, iso, reason)
    toast.success('Chat restricted', `${person.name} can't send messages until ${formatDateTime(iso)}.`)
    restricting.value = null
  } catch (err) {
    toast.error('Not restricted', getErrorMessage(err, 'Unable to restrict chat'))
  } finally {
    saving.value = false
  }
}

async function lift() {
  const person = restricting.value
  if (!person) return
  saving.value = true
  try {
    await api.liftRestriction(person.id)
    toast.success('Restriction lifted', `${person.name} can chat again.`)
    restricting.value = null
  } catch (err) {
    toast.error('Not lifted', getErrorMessage(err, 'Unable to lift the restriction'))
  } finally {
    saving.value = false
  }
}

watch(() => props.reportId, (id) => {
  if (id !== null) load(id)
}, { immediate: true })

watch(restricting, (person) => {
  if (person) until.value = toLocalInput(new Date(Date.now() + 3 * 86_400_000).toISOString())
})
</script>
