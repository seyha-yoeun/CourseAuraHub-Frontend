<template>
  <section :class="cardClass">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 :class="sectionTitle">{{ t('Teams') }}</h2>
        <p class="mt-0.5 text-xs text-white/45 light:text-slate-500">{{ t('Group members to assign a course to all of them and report on them together.') }}</p>
      </div>
      <button type="button" :class="primaryAction" :disabled="busy" @click="open(null)">{{ t('New team') }}</button>
    </div>

    <p v-if="!teams.length" class="mt-3 text-xs text-white/45 light:text-slate-500">{{ t('No teams yet.') }}</p>
    <ul v-else class="m-0 mt-3 flex list-none flex-col divide-y divide-white/6 p-0 light:divide-slate-200">
      <li v-for="team in teams" :key="team.id" class="flex flex-wrap items-center gap-3 py-2.5">
        <div class="min-w-0 flex-1">
          <span class="text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ team.name }}</span>
          <span class="block truncate text-xs text-white/45 light:text-slate-500">{{ memberNames(team) || t('Nobody in this team yet') }}</span>
        </div>
        <span class="text-xs text-white/50 light:text-slate-500">{{ t('{count} members', { count: team.memberIds.length }) }}</span>
        <button type="button" :class="neutralAction" :disabled="busy" @click="open(team)">{{ t('Edit') }}</button>
        <button type="button" :class="dangerAction" :disabled="busy" @click="deleting = team">{{ t('Delete') }}</button>
      </li>
    </ul>

    <PromptModal
      :is-open="editing"
      :title="editingId ? t('Edit team') : t('New team')"
      :confirm-label="t('Save')"
      :show-input="false"
      :loading="busy"
      :disabled="!name.trim()"
      @close="editing = false"
      @confirm="save"
    >
      <label for="team-name" :class="labelClass" class="mt-4">{{ t('Team name') }}</label>
      <input id="team-name" v-model="name" type="text" maxlength="80" required :class="inputClass">
      <fieldset class="m-0 mt-4 border-0 p-0">
        <legend :class="labelClass">{{ t('Members') }} ({{ selected.length }})</legend>
        <div class="flex max-h-60 flex-col gap-0.5 overflow-y-auto">
          <label v-for="member in members" :key="member.userId" class="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-slate-200 hover:bg-white/5 light:text-slate-800 light:hover:bg-slate-100">
            <input v-model="selected" type="checkbox" :value="member.userId" class="size-4 shrink-0 accent-brand-500">
            <span class="min-w-0 truncate">{{ member.name }} <span class="text-xs text-white/40 light:text-slate-500">{{ member.email }}</span></span>
          </label>
        </div>
      </fieldset>
    </PromptModal>

    <ConfirmDeleteModal
      :is-open="Boolean(deleting)"
      :title="t('Delete team')"
      :description="t('Only the group goes away. Its people stay in the organization and keep their courses.')"
      :item-name="deleting?.name"
      :loading="busy"
      @close="deleting = null"
      @confirm="remove"
    />
  </section>
</template>

<script setup lang="ts">
import type { OrganizationMember, OrganizationTeam } from '~/types/organization'
import ConfirmDeleteModal from '~/components/shared/ConfirmDeleteModal.vue'
import PromptModal from '~/components/shared/PromptModal.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useOrganizations } from '~/composables/useOrganizations'
import { getErrorMessage } from '~/utils/apiError'
import { cardClass, dangerAction, inputClass, labelClass, neutralAction, primaryAction, sectionTitle } from '~/utils/ui'

/** An organization's teams, for its managers. The page owns the list because assigning and reports use it too. */
const props = defineProps<{ slug: string, teams: OrganizationTeam[], members: OrganizationMember[] }>()
const emit = defineEmits<{ (e: 'changed'): void }>()

const { t } = useT()
const toast = useAppToast()
const { saveTeam, deleteTeam } = useOrganizations()

const busy = ref(false)
const editing = ref(false)
const editingId = ref<number | null>(null)
const name = ref('')
const selected = ref<string[]>([])
const deleting = ref<OrganizationTeam | null>(null)

const namesById = computed(() => new Map(props.members.map(member => [member.userId, member.name])))

function memberNames(team: OrganizationTeam) {
  return team.memberIds.map(id => namesById.value.get(id)).filter(Boolean).join(', ')
}

function open(team: OrganizationTeam | null) {
  editingId.value = team?.id ?? null
  name.value = team?.name ?? ''
  selected.value = [...(team?.memberIds ?? [])]
  editing.value = true
}

async function save() {
  busy.value = true
  try {
    const team = await saveTeam(props.slug, editingId.value, name.value.trim(), selected.value)
    toast.success(t('Team saved'), team.name)
    editing.value = false
    emit('changed')
  } catch (err) {
    toast.error(t('Team not saved'), getErrorMessage(err, t('Unable to save the team')))
  } finally {
    busy.value = false
  }
}

async function remove() {
  const team = deleting.value
  if (!team) return
  busy.value = true
  try {
    await deleteTeam(props.slug, team.id)
    toast.info(t('Team deleted'), team.name)
    deleting.value = null
    emit('changed')
  } catch (err) {
    toast.error(t('Team not deleted'), getErrorMessage(err, t('Unable to delete the team')))
  } finally {
    busy.value = false
  }
}
</script>
