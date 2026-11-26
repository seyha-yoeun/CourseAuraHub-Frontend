<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200"
      leave-active-class="transition-opacity duration-200"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div v-if="isOpen" class="fixed inset-0 z-90 flex justify-end bg-black/60 backdrop-blur-sm" @click.self="$emit('close')">
        <aside
          ref="panelRef"
          class="flex h-full w-full max-w-100 flex-col border-l border-white/10 bg-[#101814] shadow-2xl focus:outline-none light:border-slate-200 light:bg-white"
          role="dialog"
          aria-modal="true"
          :aria-label="t('Group details')"
          tabindex="-1"
        >
          <div class="flex items-center justify-between gap-3 border-b border-white/8 px-5 py-4 light:border-slate-200">
            <h3 class="text-base font-bold text-slate-50 light:text-slate-900">{{ t('Group details') }}</h3>
            <button type="button" :class="iconButton" :aria-label="t('Close')" @click="$emit('close')"><X :size="18" /></button>
          </div>

          <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <section>
              <!-- The group at a glance: its picture, name, course and the faces in it -->
              <div
                v-if="!editing"
                class="relative overflow-hidden rounded-2xl border border-white/10 bg-linear-to-br from-violet-500/14 via-white/3 to-brand-500/12 px-4 pt-5 pb-4 text-center light:border-slate-200 light:from-violet-50 light:via-white light:to-brand-50"
              >
                <button
                  v-if="canManage && active"
                  type="button"
                  :class="iconButton"
                  class="absolute top-2.5 right-2.5"
                  :title="t('Edit group')"
                  :aria-label="t('Edit group')"
                  @click="startEdit"
                >
                  <Pencil :size="15" />
                </button>
                <ChatAvatar type="group" size="lg" class="mx-auto ring-4 ring-violet-400/15" />
                <p class="mt-3 text-lg font-extrabold tracking-tight text-slate-50 light:text-slate-900">{{ conversation.title }}</p>
                <p v-if="conversation.group?.description" class="mx-auto mt-1 max-w-xs text-[13px] whitespace-pre-line text-white/60 light:text-slate-600">{{ conversation.group.description }}</p>
                <div class="mt-3 flex flex-wrap justify-center gap-1.5">
                  <span v-if="conversation.course" :class="chip"><BookOpen :size="12" /> {{ conversation.course.title }}</span>
                  <span v-if="conversation.status === 'archived'" :class="chip" class="border-amber-400/30! text-amber-300! light:text-amber-700!"><Archive :size="12" /> {{ t('Archived') }}</span>
                  <span v-if="conversation.group?.allowMemberInvites" :class="chip"><UserPlus :size="12" /> {{ t('Members can invite others') }}</span>
                </div>
                <div v-if="members.length" class="mt-4 flex items-center justify-center gap-2.5">
                  <div class="flex -space-x-2">
                    <ChatAvatar v-for="member in faces" :key="member.user.id ?? member.user.name" :person="member.user" size="sm" class="ring-2 ring-[#151f1a] light:ring-white" />
                  </div>
                  <span class="text-xs font-semibold text-white/60 light:text-slate-600">
                    {{ t('{count} members', { count: members.length }) }}
                  </span>
                </div>
              </div>
              <form v-else class="flex flex-col gap-3" @submit.prevent="saveEdit">
                <div>
                  <label :class="labelClass" for="edit-group-title">{{ t('Group name') }}</label>
                  <input id="edit-group-title" v-model="form.title" type="text" maxlength="80" required :class="inputClass">
                </div>
                <div>
                  <label :class="labelClass" for="edit-group-description">{{ t('Description') }}</label>
                  <textarea id="edit-group-description" v-model="form.description" rows="3" maxlength="500" :class="inputClass" />
                </div>
                <AppSwitch v-model="form.allowMemberInvites" :label="t('Members can invite others')" />
                <div class="flex justify-end gap-2">
                  <button type="button" :class="neutralAction" @click="editing = false">{{ t('Cancel') }}</button>
                  <button type="submit" :class="primaryAction" :disabled="busy || !form.title.trim()">{{ t('Save') }}</button>
                </div>
              </form>
            </section>

            <section class="mt-6">
              <div class="mb-2 flex items-center justify-between">
                <h4 class="text-xs font-bold tracking-wide text-white/50 uppercase light:text-slate-500">{{ t('Members') }} · {{ members.length }}</h4>
                <button v-if="canInvite && active" type="button" :class="primaryAction" @click="inviting = !inviting">
                  <UserPlus :size="12" class="mr-1 inline" />{{ inviting ? t('Done') : t('Invite') }}
                </button>
              </div>

              <div v-if="inviting && conversation.course" class="mb-4 rounded-xl border border-white/10 bg-white/4 p-3 light:border-slate-200 light:bg-slate-50">
                <MembersPicker
                  v-model:selected-ids="inviteIds"
                  :course-slug="conversation.course.slug"
                  :exclude-ids="memberIds"
                  multiple
                  :max="20"
                />
                <button type="button" :class="primaryButton" class="mt-3 w-full" :disabled="busy || !inviteIds.length" @click="sendInvites">
                  {{ t('Send {count} invites', { count: inviteIds.length }) }}
                </button>
              </div>

              <label v-if="members.length > 8" class="relative mb-2 block">
                <Search :size="14" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-white/35 light:text-slate-400" />
                <input v-model="memberQuery" type="search" :placeholder="t('Find a member')" :aria-label="t('Find a member')" :class="inputClass" class="rounded-full! py-2! pl-9!">
              </label>

              <div v-if="membersLoading" class="flex flex-col gap-2">
                <div v-for="n in 4" :key="n" class="h-11 animate-pulse rounded-xl bg-white/5 light:bg-slate-100" />
              </div>
              <p v-else-if="!shownMembers.length" class="py-4 text-center text-[13px] text-white/45 light:text-slate-500">{{ t('Nobody matches.') }}</p>
              <ul v-else class="flex flex-col gap-1">
                <li v-for="member in shownMembers" :key="member.user.id ?? member.user.name" class="rounded-xl px-2 py-2 transition-colors hover:bg-white/4 light:hover:bg-slate-50">
                  <div class="flex items-center gap-3">
                    <ChatAvatar :person="member.user" size="sm" />
                    <div class="min-w-0 flex-1">
                      <p class="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-slate-100 light:text-slate-900">
                        <span class="truncate">{{ member.user.name }}</span>
                        <span v-if="member.user.id === myId" class="shrink-0 rounded-full bg-white/8 px-1.5 text-[10px] font-semibold text-white/60 light:bg-slate-100 light:text-slate-500">{{ t('You') }}</span>
                        <span v-if="member.user.staff" class="shrink-0 rounded bg-brand-500/15 px-1 text-[10px] text-brand-300 light:bg-brand-50 light:text-brand-700">{{ t('Staff') }}</span>
                      </p>
                      <p class="text-[11px] text-white/40 light:text-slate-400">{{ t('Joined {date}', { date: formatDate(member.joinedAt) }) }}</p>
                    </div>
                    <span
                      v-if="member.role !== 'member'"
                      class="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                      :class="member.role === 'owner'
                        ? 'bg-amber-400/15 text-amber-300 light:bg-amber-50 light:text-amber-700'
                        : 'bg-brand-500/15 text-brand-300 light:bg-brand-50 light:text-brand-700'"
                    >
                      <Crown v-if="member.role === 'owner'" :size="11" /><ShieldCheck v-else :size="11" />
                      {{ t(roleLabel(member.role)) }}
                    </span>
                  </div>
                  <div v-if="active && member.user.id !== myId && actionsFor(member).length" class="mt-1.5 flex flex-wrap gap-1.5 pl-11">
                    <button
                      v-for="action in actionsFor(member)"
                      :key="action.key"
                      type="button"
                      :class="action.danger ? dangerAction : neutralAction"
                      :disabled="busy"
                      @click="action.run()"
                    >{{ t(action.label) }}</button>
                  </div>
                </li>
              </ul>
            </section>
          </div>

          <div class="flex flex-col gap-2 border-t border-white/8 px-5 py-4 light:border-slate-200">
            <button type="button" :class="dangerAction" class="w-full py-2!" :disabled="busy" @click="confirm = { kind: 'leave' }">
              <LogOut :size="13" class="mr-1 inline" />{{ t('Leave group') }}
            </button>
            <button v-if="conversation.myRole === 'owner' && active" type="button" :class="dangerAction" class="w-full py-2!" :disabled="busy" @click="archiveOpen = true">
              <Archive :size="13" class="mr-1 inline" />{{ t('Archive group') }}
            </button>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>

  <PromptModal
    :is-open="confirm !== null"
    :title="confirmTitle"
    :description="confirmDescription"
    :confirm-label="confirmLabel"
    :tone="confirm?.kind === 'role' ? 'primary' : 'danger'"
    :show-input="false"
    :loading="busy"
    @close="confirm = null"
    @confirm="runConfirm"
  />

  <ConfirmDeleteModal
    :is-open="archiveOpen"
    :title="t('Archive this group?')"
    :description="t('Members keep the history but nobody can write in it any more. Open invites are cancelled.')"
    :item-name="conversation.title"
    :loading="busy"
    @close="archiveOpen = false"
    @confirm="archive"
  />
</template>

<script setup lang="ts">
import { Archive, BookOpen, Crown, LogOut, Pencil, Search, ShieldCheck, UserPlus, X } from 'lucide-vue-next'
import type { ChatConversation, ChatGroupMember, ChatRole } from '~/types/chat'
import AppSwitch from '~/components/shared/AppSwitch.vue'
import ChatAvatar from '~/components/chat/ChatAvatar.vue'
import ConfirmDeleteModal from '~/components/shared/ConfirmDeleteModal.vue'
import MembersPicker from '~/components/chat/MembersPicker.vue'
import PromptModal from '~/components/shared/PromptModal.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useAuthStore } from '~/composables/useAuth'
import { useChatApi } from '~/composables/useChatApi'
import { useModalA11y } from '~/composables/useModalA11y'
import { getErrorMessage } from '~/utils/apiError'
import { formatDate } from '~/utils/dateTime'
import { dangerAction, inputClass, labelClass, neutralAction, primaryAction, primaryButton } from '~/utils/ui'

type Confirm =
  | { kind: 'leave' }
  | { kind: 'remove', member: ChatGroupMember }
  | { kind: 'transfer', member: ChatGroupMember }
  | { kind: 'role', member: ChatGroupMember, role: Exclude<ChatRole, 'owner'> }

interface MemberAction {
  key: string
  label: string
  danger?: boolean
  run: () => void
}

/** Members, roles and settings of a study group; what's offered depends on my role in it. */
const props = defineProps<{
  isOpen: boolean
  conversation: ChatConversation
}>()

const emit = defineEmits<{
  (e: 'close' | 'changed' | 'left'): void
}>()

const { t } = useT()
const toast = useAppToast()
const auth = useAuthStore()
const api = useChatApi()

const panelRef = ref<HTMLElement | null>(null)
const members = ref<ChatGroupMember[]>([])
const membersLoading = ref(false)
const busy = ref(false)
const editing = ref(false)
const inviting = ref(false)
const inviteIds = ref<string[]>([])
const archiveOpen = ref(false)
const confirm = ref<Confirm | null>(null)
const form = reactive({ title: '', description: '', allowMemberInvites: false })

const iconButton = 'cursor-pointer rounded-lg p-1.5 text-white/60 hover:bg-white/8 hover:text-white light:text-slate-500 light:hover:bg-slate-100'

const myId = computed(() => auth.user?.userId ?? null)
const active = computed(() => props.conversation.status === 'active')
const canManage = computed(() => props.conversation.myRole === 'owner' || props.conversation.myRole === 'admin')
const canInvite = computed(() => canManage.value || Boolean(props.conversation.group?.allowMemberInvites))
const memberIds = computed(() => members.value.flatMap(member => member.user.id ? [member.user.id] : []))
const memberQuery = ref('')
const chip = 'inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/15 px-2.5 py-1 text-[11px] font-semibold text-white/70 light:border-slate-200 light:bg-white light:text-slate-600'

// Owner first, then admins, then everyone else by name
const ROLE_ORDER: Record<ChatRole, number> = { owner: 0, admin: 1, member: 2 }
const sortedMembers = computed(() => [...members.value].sort((a, b) =>
  ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.user.name.localeCompare(b.user.name)))
const shownMembers = computed(() => {
  const term = memberQuery.value.trim().toLowerCase()
  return term ? sortedMembers.value.filter(member => member.user.name.toLowerCase().includes(term)) : sortedMembers.value
})
// A few faces for the group card
const faces = computed(() => sortedMembers.value.slice(0, 5))

useModalA11y({
  isOpen: computed(() => props.isOpen && confirm.value === null && !archiveOpen.value),
  dialogRef: panelRef,
  onClose: () => emit('close'),
})

function roleLabel(role: ChatRole) {
  return role === 'owner' ? 'Owner' : role === 'admin' ? 'Admin' : 'Member'
}

function actionsFor(member: ChatGroupMember): MemberAction[] {
  const mine = props.conversation.myRole
  const actions: MemberAction[] = []
  if (mine === 'owner' && member.role !== 'owner') {
    actions.push(member.role === 'admin'
      ? { key: 'demote', label: 'Make member', run: () => { confirm.value = { kind: 'role', member, role: 'member' } } }
      : { key: 'promote', label: 'Make admin', run: () => { confirm.value = { kind: 'role', member, role: 'admin' } } })
    actions.push({ key: 'transfer', label: 'Make owner', run: () => { confirm.value = { kind: 'transfer', member } } })
  }
  if ((mine === 'owner' && member.role !== 'owner') || (mine === 'admin' && member.role === 'member')) {
    actions.push({ key: 'remove', label: 'Remove', danger: true, run: () => { confirm.value = { kind: 'remove', member } } })
  }
  return actions
}

const confirmTitle = computed(() => {
  const value = confirm.value
  if (!value) return ''
  if (value.kind === 'leave') return t('Leave this group?')
  if (value.kind === 'remove') return t('Remove {name}?', { name: value.member.user.name })
  if (value.kind === 'transfer') return t('Make {name} the owner?', { name: value.member.user.name })
  return value.role === 'admin' ? t('Make {name} an admin?', { name: value.member.user.name }) : t('Make {name} a member?', { name: value.member.user.name })
})

const confirmDescription = computed(() => {
  const value = confirm.value
  if (!value) return ''
  if (value.kind === 'leave') {
    return props.conversation.myRole === 'owner'
      ? t('Ownership passes to the longest-serving admin, or member. You need a new invite to come back.')
      : t('You need a new invite to come back.')
  }
  if (value.kind === 'remove') return t('They lose access to the group at once and need a new invite to come back.')
  if (value.kind === 'transfer') return t('You become an admin. Only the owner can change roles or archive the group.')
  return value.role === 'admin' ? t('Admins can invite, remove members and edit the group.') : t('They keep their membership but lose admin rights.')
})

const confirmLabel = computed(() => {
  const value = confirm.value
  if (!value) return t('Confirm')
  if (value.kind === 'leave') return t('Leave')
  if (value.kind === 'remove') return t('Remove')
  if (value.kind === 'transfer') return t('Transfer')
  return t('Confirm')
})

async function loadMembers() {
  membersLoading.value = true
  try {
    members.value = await api.groupMembers(props.conversation.id)
  } catch (err) {
    toast.error(t('Unable to load group members'), getErrorMessage(err, t('Try again in a moment')))
  } finally {
    membersLoading.value = false
  }
}

function startEdit() {
  form.title = props.conversation.title
  form.description = props.conversation.group?.description ?? ''
  form.allowMemberInvites = props.conversation.group?.allowMemberInvites ?? false
  editing.value = true
}

async function saveEdit() {
  busy.value = true
  try {
    await api.updateGroup(props.conversation.id, {
      title: form.title.trim(),
      description: form.description.trim(),
      allowMemberInvites: form.allowMemberInvites,
      version: props.conversation.group?.version ?? 0,
    })
    editing.value = false
    toast.success(t('Group updated'))
    emit('changed')
  } catch (err) {
    const conflict = (err as { statusCode?: number })?.statusCode === 409
    toast.error(conflict ? t('Someone else changed this group') : t('Not saved'),
      conflict ? t('We reloaded it. Check the changes and try again.') : getErrorMessage(err, t('Unable to update the group')))
    if (conflict) {
      editing.value = false
      emit('changed')
    }
  } finally {
    busy.value = false
  }
}

async function sendInvites() {
  busy.value = true
  try {
    const { results } = await api.invite(props.conversation.id, inviteIds.value)
    const invited = results.filter(result => result.status === 'invited').length
    const skipped = results.length - invited
    toast.success(t('Invites sent'), skipped
      ? t('{invited} invited, {skipped} could not be invited', { invited, skipped })
      : t('{invited} invited', { invited }))
    inviteIds.value = []
    inviting.value = false
  } catch (err) {
    toast.error(t('Invites not sent'), getErrorMessage(err, t('Unable to send invites')))
  } finally {
    busy.value = false
  }
}

async function runConfirm() {
  const value = confirm.value
  if (!value) return
  busy.value = true
  try {
    if (value.kind === 'leave') {
      await api.leave(props.conversation.id)
      toast.success(t('You left the group'))
      confirm.value = null
      emit('left')
      return
    }
    const userId = value.member.user.id
    if (!userId) return
    if (value.kind === 'remove') await api.removeMember(props.conversation.id, userId)
    else if (value.kind === 'transfer') await api.transfer(props.conversation.id, userId)
    else await api.changeRole(props.conversation.id, userId, value.role)
    confirm.value = null
    await loadMembers()
    emit('changed')
  } catch (err) {
    toast.error(t('Not done'), getErrorMessage(err, t('Unable to update the group')))
  } finally {
    busy.value = false
  }
}

async function archive() {
  busy.value = true
  try {
    await api.archiveGroup(props.conversation.id)
    archiveOpen.value = false
    toast.success(t('Group archived'))
    emit('changed')
  } catch (err) {
    toast.error(t('Not archived'), getErrorMessage(err, t('Unable to archive the group')))
  } finally {
    busy.value = false
  }
}

watch(() => props.isOpen, (open) => {
  if (!open) return
  memberQuery.value = ''
  editing.value = false
  inviting.value = false
  inviteIds.value = []
  loadMembers()
}, { immediate: true })
</script>
