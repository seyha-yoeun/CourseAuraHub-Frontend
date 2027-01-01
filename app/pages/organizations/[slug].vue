<template>
  <div class="flex flex-col gap-5">
    <NuxtLink to="/organizations" class="text-[13px] font-semibold text-brand-300 no-underline light:text-brand-700">{{ t('All organizations') }}</NuxtLink>

    <div v-if="pending" class="h-40 animate-pulse rounded-[18px] bg-white/5 light:bg-slate-100" />
    <p v-else-if="error || !organization" :class="emptyBox">{{ getErrorMessage(error, t('Unable to load the organization')) }}</p>

    <template v-else>
      <div>
        <h1 :class="pageTitle">{{ organization.name }}</h1>
        <p :class="pageSubtitle" class="capitalize">{{ t(organization.role ?? 'member') }} · {{ t('{count} members', { count: organization.members.length }) }}</p>
      </div>

      <!-- Seats -->
      <section :class="cardClass">
        <h2 :class="sectionTitle">{{ t('Course seats') }}</h2>
        <p v-if="!organization.seats.length" class="mt-2 text-xs text-white/45 light:text-slate-500">{{ t('No seats yet. An admin adds them when your organization buys a course.') }}</p>
        <ul v-else class="m-0 mt-3 flex list-none flex-col gap-3 p-0">
          <li v-for="seat in organization.seats" :key="seat.courseSlug" class="flex flex-wrap items-center gap-3">
            <div class="min-w-0 flex-1">
              <NuxtLink :to="`/courses/${seat.courseSlug}`" class="font-semibold text-slate-100 no-underline hover:text-brand-300 light:text-slate-900 light:hover:text-brand-700">{{ seat.courseTitle }}</NuxtLink>
              <div class="mt-1.5 flex items-center gap-2">
                <div class="w-40"><ProgressBar :value="seat.total ? Math.round(seat.used / seat.total * 100) : 0" /></div>
                <span class="text-xs text-white/50 light:text-slate-500">{{ t('{used} of {total} used', { used: seat.used, total: seat.total }) }}</span>
              </div>
            </div>
            <form v-if="canManage && seat.used < seat.total" class="flex flex-wrap items-center gap-2" @submit.prevent="assign(seat)">
              <div class="w-52">
                <AppDropdown :model-value="assignees[seat.courseSlug] ?? ''" :options="assigneeOptions" :placeholder="t('Choose a member or team')" size="sm" :aria-label="t('Member or team to assign')" @update:model-value="value => assignees[seat.courseSlug] = String(value)" />
              </div>
              <input v-model="dueDates[seat.courseSlug]" type="date" :min="todayInput" :class="inputClass" class="w-38!" :aria-label="t('Finish by (optional)')" :title="t('Finish by (optional)')">
              <button type="submit" :class="primaryAction" :disabled="!assignees[seat.courseSlug] || busy">{{ t('Assign') }}</button>
            </form>
          </li>
        </ul>
      </section>

      <!-- Invite -->
      <section v-if="canManage" :class="cardClass">
        <h2 :class="sectionTitle">{{ t('Invite someone') }}</h2>
        <form class="mt-3 grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end" @submit.prevent="invite">
          <div>
            <label for="invite-email" :class="labelClass">{{ t('Email') }}</label>
            <input id="invite-email" v-model="inviteEmail" type="email" required :class="inputClass">
          </div>
          <div>
            <label for="invite-role" :class="labelClass">{{ t('Role') }}</label>
            <AppDropdown id="invite-role" v-model="inviteRole" :options="roleOptions" :aria-label="t('Role')" />
          </div>
          <button type="submit" :class="primaryButton" :disabled="busy || !inviteEmail.trim()">{{ t('Send invitation') }}</button>
        </form>
        <div v-if="lastInvite" class="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3 py-2 text-xs text-white/70 light:border-emerald-200 light:bg-emerald-50 light:text-slate-700">
          <span class="min-w-0 flex-1 truncate">{{ t('Invitation emailed to {email}. You can also share the link:', { email: lastInvite.email }) }} <span class="font-mono">{{ lastInvite.inviteUrl }}</span></span>
          <button type="button" :class="neutralAction" @click="copyInvite">{{ t('Copy link') }}</button>
        </div>
      </section>

      <!-- Members -->
      <section :class="cardClass">
        <h2 :class="sectionTitle">{{ t('Members') }}</h2>
        <ul class="m-0 mt-3 flex list-none flex-col divide-y divide-white/6 p-0 light:divide-slate-200">
          <li v-for="member in organization.members" :key="member.userId" class="flex flex-wrap items-center gap-3 py-2.5">
            <div class="min-w-0 flex-1">
              <span class="text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ member.name }}</span>
              <span class="block text-xs text-white/45 light:text-slate-500">{{ member.email }} · {{ t('Joined {date}', { date: formatDate(member.joinedAt) }) }}</span>
            </div>
            <span class="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-semibold capitalize text-white/65 light:border-slate-200 light:bg-slate-100 light:text-slate-600">{{ t(member.role) }}</span>
            <button
              v-if="canManage && member.role !== 'owner' && member.userId !== auth.user?.userId"
              type="button"
              :class="dangerAction"
              :disabled="busy"
              @click="removing = member"
            >
              {{ t('Remove') }}
            </button>
          </li>
        </ul>
      </section>

      <OrganizationTeams v-if="canManage" :slug="slug" :teams="teams ?? []" :members="organization.members" @changed="teamsChanged" />

      <OrganizationReport v-if="canManage" ref="report" :slug="slug" :teams="teams ?? []" />

      <!-- Overdue -->
      <section v-if="canManage && (overdue?.length || overdueError)" :class="cardClass">
        <h2 :class="sectionTitle">{{ t('Overdue training') }}</h2>
        <p v-if="overdueError" class="mt-2 text-xs text-rose-400 light:text-rose-600">{{ getErrorMessage(overdueError, t('Unable to load overdue training')) }}</p>
        <ul v-else class="m-0 mt-3 flex list-none flex-col divide-y divide-white/6 p-0 light:divide-slate-200">
          <li v-for="item in overdue" :key="`${item.userId}-${item.courseSlug}`" class="flex flex-wrap items-center gap-3 py-2.5">
            <div class="min-w-0 flex-1">
              <span class="text-[13px] font-semibold text-slate-100 light:text-slate-900">{{ item.name }}</span>
              <span class="block text-xs text-white/45 light:text-slate-500">{{ item.email }} · {{ item.courseTitle }} · {{ item.completedLessons }}/{{ item.totalLessons }}</span>
            </div>
            <span class="text-xs font-semibold text-rose-400 light:text-rose-600">{{ t('Was due {date}', { date: formatDate(item.dueAt) }) }}</span>
            <button type="button" :class="neutralAction" :disabled="busy" @click="editDeadline(item)">{{ t('Change deadline') }}</button>
          </li>
        </ul>
      </section>

      <!-- Progress -->
      <section v-if="canManage" :class="cardClass">
        <h2 :class="sectionTitle">{{ t('Learning progress') }}</h2>
        <p v-if="!progress?.length" class="mt-2 text-xs text-white/45 light:text-slate-500">{{ t('No assigned courses yet.') }}</p>
        <div v-else class="mt-3 overflow-x-auto">
          <table class="w-full min-w-140 border-collapse text-left text-[13px]">
            <thead>
              <tr :class="headRow">
                <th class="px-3 py-2 font-semibold">{{ t('Member') }}</th>
                <th class="px-3 py-2 font-semibold">{{ t('Course') }}</th>
                <th class="px-3 py-2 font-semibold">{{ t('Progress') }}</th>
                <th class="px-3 py-2 font-semibold">{{ t('Deadline') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/6 light:divide-slate-200">
              <template v-for="member in progress" :key="member.userId">
                <tr v-for="(course, index) in member.courses" :key="`${member.userId}-${course.courseSlug}`">
                  <td class="px-3 py-2 text-slate-100 light:text-slate-900">{{ index === 0 ? member.name : '' }}</td>
                  <td class="px-3 py-2 text-white/70 light:text-slate-600">{{ course.courseTitle }}</td>
                  <td class="px-3 py-2">
                    <div class="flex items-center gap-2">
                      <div class="w-32"><ProgressBar :value="course.totalLessons ? Math.round(course.completedLessons / course.totalLessons * 100) : 0" /></div>
                      <span class="text-xs text-white/50 light:text-slate-500">{{ course.completedLessons }}/{{ course.totalLessons }}</span>
                      <NuxtLink v-if="course.certificateNumber" :to="`/certificates/${course.certificateNumber}`" class="text-xs font-semibold text-emerald-400 no-underline light:text-emerald-700">{{ t('Certificate') }}</NuxtLink>
                    </div>
                  </td>
                  <td class="px-3 py-2">
                    <span v-if="course.completed" class="text-xs text-emerald-400 light:text-emerald-700">{{ t('Completed') }}</span>
                    <div v-else class="flex items-center gap-2">
                      <span v-if="course.dueAt" class="text-xs" :class="course.overdue ? 'font-semibold text-rose-400 light:text-rose-600' : 'text-white/60 light:text-slate-600'">{{ formatDate(course.dueAt) }}</span>
                      <button type="button" :class="neutralAction" :disabled="busy" @click="editDeadline({ ...course, userId: member.userId, name: member.name })">{{ course.dueAt ? t('Change') : t('Set deadline') }}</button>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <PromptModal
      :is-open="Boolean(editing)"
      :title="t('Training deadline')"
      :description="editing ? `${editing.name} · ${editing.courseTitle}` : undefined"
      :confirm-label="t('Save')"
      :show-input="false"
      :loading="busy"
      @close="editing = null"
      @confirm="saveDeadline"
    >
      <label for="training-deadline" :class="labelClass" class="mt-4">{{ t('Finish by') }}</label>
      <input id="training-deadline" v-model="editingDate" type="date" :min="todayInput" :class="inputClass">
      <p class="mt-1.5 text-xs text-white/45 light:text-slate-500">{{ t('The member is told about the new date. Leave it empty for no deadline.') }}</p>
    </PromptModal>

    <ConfirmDeleteModal
      :is-open="Boolean(removing)"
      :title="t('Remove member')"
      :description="t('They leave the organization. Courses they already started stay theirs.')"
      :item-name="removing ? `${removing.name} · ${removing.email}` : undefined"
      :loading="busy"
      @close="removing = null"
      @confirm="remove"
    />
  </div>
</template>

<script setup lang="ts">
import type { OrganizationInvite, OrganizationMember, OrganizationRole, OrganizationSeat } from '~/types/organization'
import ProgressBar from '~/components/learning/ProgressBar.vue'
import OrganizationReport from '~/components/organization/OrganizationReport.vue'
import OrganizationTeams from '~/components/organization/OrganizationTeams.vue'
import AppDropdown from '~/components/shared/AppDropdown.vue'
import ConfirmDeleteModal from '~/components/shared/ConfirmDeleteModal.vue'
import PromptModal from '~/components/shared/PromptModal.vue'
import { useAppToast } from '~/composables/useAppToast'
import { useOrganizations } from '~/composables/useOrganizations'
import { getErrorMessage } from '~/utils/apiError'
import { endOfDay, formatDate, toDateInput } from '~/utils/dateTime'
import {
  cardClass, dangerAction, emptyBox, headRow, inputClass, labelClass, neutralAction, pageSubtitle, pageTitle,
  primaryAction, primaryButton, sectionTitle,
} from '~/utils/ui'

const { t } = useT()
const route = useRoute()
const auth = useAuth()
const toast = useAppToast()
const { fetchOrganization, fetchTeams, inviteMember, assignSeat, assignTeam, setTrainingDeadline, fetchOverdueTraining, removeMember, fetchMemberProgress } = useOrganizations()
const slug = computed(() => String(route.params.slug))

const { data: organization, pending, error, refresh } = await useAsyncData(
  () => `organization-${slug.value}`,
  () => fetchOrganization(slug.value),
  { server: false, watch: [slug] },
)
useHead({ title: computed(() => organization.value?.name ?? t('Organization')) })

const canManage = computed(() => organization.value?.role === 'owner' || organization.value?.role === 'manager')

const { data: progress, refresh: refreshProgress } = await useAsyncData(
  () => `organization-progress-${slug.value}`,
  () => canManage.value ? fetchMemberProgress(slug.value) : Promise.resolve([]),
  { server: false, watch: [slug, canManage] },
)

const { data: overdue, error: overdueError, refresh: refreshOverdue } = await useAsyncData(
  () => `organization-overdue-${slug.value}`,
  () => canManage.value ? fetchOverdueTraining(slug.value) : Promise.resolve([]),
  { server: false, watch: [slug, canManage] },
)

// A failure only hides the teams; everything else on the page works without them
const { data: teams, refresh: refreshTeams } = await useAsyncData(
  () => `organization-teams-${slug.value}`,
  () => canManage.value ? fetchTeams(slug.value).catch(() => []) : Promise.resolve([]),
  { server: false, watch: [slug, canManage] },
)

const TEAM_PREFIX = 'team:'
const assigneeOptions = computed(() => [
  ...(teams.value ?? []).filter(team => team.memberIds.length).map(team => ({ value: `${TEAM_PREFIX}${team.id}`, label: t('Team: {name}', { name: team.name }) })),
  ...(organization.value?.members ?? []).map(member => ({ value: member.userId, label: member.name })),
])
const roleOptions = computed(() => [
  { value: 'member', label: t('Member') },
  { value: 'manager', label: t('Manager') },
])

const report = ref<InstanceType<typeof OrganizationReport> | null>(null)
const busy = ref(false)
const assignees = reactive<Record<string, string>>({})
const dueDates = reactive<Record<string, string>>({})
const todayInput = toDateInput(new Date().toISOString())
const editing = ref<{ userId: string, name: string, courseSlug: string, courseTitle: string } | null>(null)
const editingDate = ref('')
const inviteEmail = ref('')
const inviteRole = ref<OrganizationRole>('member')
const lastInvite = ref<OrganizationInvite | null>(null)
const removing = ref<OrganizationMember | null>(null)

async function assign(seat: OrganizationSeat) {
  const assignee = assignees[seat.courseSlug]
  if (!assignee) return
  const dueAt = endOfDay(dueDates[seat.courseSlug] ?? '')
  busy.value = true
  try {
    if (assignee.startsWith(TEAM_PREFIX)) {
      const result = await assignTeam(slug.value, seat.courseSlug, Number(assignee.slice(TEAM_PREFIX.length)), dueAt)
      toast.success(t('{count} seats assigned', { count: result.assigned }), result.alreadyEnrolled
        ? t('{count} already had the course; nothing changed for them.', { count: result.alreadyEnrolled })
        : seat.courseTitle)
    } else {
      await assignSeat(slug.value, seat.courseSlug, assignee, dueAt)
      toast.success(t('Seat assigned'), seat.courseTitle)
    }
    assignees[seat.courseSlug] = ''
    dueDates[seat.courseSlug] = ''
    await Promise.all([refresh(), refreshProgress(), report.value?.refresh()])
  } catch (err) {
    toast.error(t('Seat not assigned'), getErrorMessage(err, t('Unable to assign the seat')))
  } finally {
    busy.value = false
  }
}

async function teamsChanged() {
  await Promise.all([refreshTeams(), report.value?.refresh()])
}

function editDeadline(item: { userId: string, name: string, courseSlug: string, courseTitle: string, dueAt: string | null }) {
  editing.value = { userId: item.userId, name: item.name, courseSlug: item.courseSlug, courseTitle: item.courseTitle }
  // A date that has passed can't be saved again, so it starts empty
  editingDate.value = item.dueAt && new Date(item.dueAt).getTime() > Date.now() ? toDateInput(item.dueAt) : ''
}

async function saveDeadline() {
  const item = editing.value
  if (!item) return
  busy.value = true
  try {
    await setTrainingDeadline(slug.value, item.courseSlug, item.userId, endOfDay(editingDate.value) ?? null)
    toast.success(editingDate.value ? t('Deadline saved') : t('Deadline removed'), `${item.name} · ${item.courseTitle}`)
    editing.value = null
    await Promise.all([refreshProgress(), refreshOverdue(), report.value?.refresh()])
  } catch (err) {
    toast.error(t('Deadline not saved'), getErrorMessage(err, t('Unable to save the deadline')))
  } finally {
    busy.value = false
  }
}

async function invite() {
  busy.value = true
  try {
    lastInvite.value = await inviteMember(slug.value, inviteEmail.value.trim(), inviteRole.value)
    toast.success(t('Invitation sent'), lastInvite.value.email)
    inviteEmail.value = ''
  } catch (err) {
    toast.error(t('Invitation not sent'), getErrorMessage(err, t('Unable to send the invitation')))
  } finally {
    busy.value = false
  }
}

async function copyInvite() {
  if (!lastInvite.value) return
  try {
    await navigator.clipboard.writeText(lastInvite.value.inviteUrl)
    toast.success(t('Link copied'))
  } catch {
    toast.error(t('Could not copy the link'), lastInvite.value.inviteUrl)
  }
}

async function remove() {
  const member = removing.value
  if (!member) return
  busy.value = true
  try {
    await removeMember(slug.value, member.userId)
    toast.info(t('Member removed'), member.name)
    removing.value = null
    await Promise.all([refresh(), refreshProgress(), refreshOverdue(), teamsChanged()])
  } catch (err) {
    toast.error(t('Member not removed'), getErrorMessage(err, t('Unable to remove the member')))
  } finally {
    busy.value = false
  }
}
</script>
