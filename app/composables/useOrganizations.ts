import type {
  MyTraining,
  OrganizationAnalytics,
  OrganizationDetail,
  OrganizationInvite,
  OrganizationMemberProgress,
  OrganizationRole,
  OrganizationSeat,
  OrganizationSummary,
  OrganizationTeam,
  OrganizationTeamAssigned,
  OverdueTraining,
} from '~/types/organization'
import { downloadFile, today } from '~/utils/download'

/** Team accounts: the admin creates them and sells seats, owners and managers run them. */
export function useOrganizations() {
  async function fetchMyOrganizations() {
    return await $fetch<OrganizationSummary[]>('/api/me/organizations')
  }

  async function fetchOrganization(slug: string) {
    return await $fetch<OrganizationDetail>(`/api/me/organizations/${encodeURIComponent(slug)}`)
  }

  async function inviteMember(slug: string, email: string, role: OrganizationRole) {
    return await $fetch<OrganizationInvite>(`/api/me/organizations/${encodeURIComponent(slug)}/invites`, {
      method: 'POST',
      body: { email, role },
    })
  }

  async function acceptInvite(token: string) {
    return await $fetch<OrganizationSummary>('/api/me/organization-invites/accept', { method: 'POST', body: { token } })
  }

  /** @param dueAt ISO time the member should finish by; leave out for no deadline */
  async function assignSeat(slug: string, courseSlug: string, userId: string, dueAt?: string) {
    return await $fetch<OrganizationSeat>(
      `/api/me/organizations/${encodeURIComponent(slug)}/seats/${encodeURIComponent(courseSlug)}/assignments`,
      { method: 'POST', body: { userId, dueAt } },
    )
  }

  /** @param dueAt the new deadline as an ISO time; null removes it */
  async function setTrainingDeadline(slug: string, courseSlug: string, userId: string, dueAt: string | null) {
    return await $fetch(
      `/api/me/organizations/${encodeURIComponent(slug)}/seats/${encodeURIComponent(courseSlug)}/assignments/${encodeURIComponent(userId)}/deadline`,
      { method: 'PUT', body: { dueAt } },
    )
  }

  async function fetchOverdueTraining(slug: string) {
    return await $fetch<OverdueTraining[]>(`/api/me/organizations/${encodeURIComponent(slug)}/overdue`)
  }

  async function fetchTeams(slug: string) {
    return await $fetch<OrganizationTeam[]>(`/api/me/organizations/${encodeURIComponent(slug)}/teams`)
  }

  /** @param teamId null creates a team; otherwise renames it and replaces its members */
  async function saveTeam(slug: string, teamId: number | null, name: string, memberIds: string[]) {
    const teams = `/api/me/organizations/${encodeURIComponent(slug)}/teams`
    return teamId === null
      ? await $fetch<OrganizationTeam>(teams, { method: 'POST', body: { name, memberIds } })
      : await $fetch<OrganizationTeam>(`${teams}/${teamId}`, { method: 'PUT', body: { name, memberIds } })
  }

  async function deleteTeam(slug: string, teamId: number) {
    return await $fetch(`/api/me/organizations/${encodeURIComponent(slug)}/teams/${teamId}`, { method: 'DELETE' })
  }

  /** Gives a seat to everyone in the team without the course, or to nobody when there aren't enough. */
  async function assignTeam(slug: string, courseSlug: string, teamId: number, dueAt?: string) {
    return await $fetch<OrganizationTeamAssigned>(
      `/api/me/organizations/${encodeURIComponent(slug)}/teams/${teamId}/courses/${encodeURIComponent(courseSlug)}`,
      { method: 'POST', body: { dueAt } },
    )
  }

  /** @param teamId limits the report to one team */
  async function fetchOrganizationAnalytics(slug: string, teamId?: number) {
    return await $fetch<OrganizationAnalytics>(`/api/me/organizations/${encodeURIComponent(slug)}/analytics`, { query: { teamId } })
  }

  /** CSV with one row per member and assigned course. */
  async function downloadTrainingReport(slug: string, teamId?: number) {
    await downloadFile(`/api/me/organizations/${encodeURIComponent(slug)}/exports/training`, `${slug}-training-${today()}.csv`, { teamId })
  }

  async function fetchMyTraining() {
    return await $fetch<MyTraining[]>('/api/me/training')
  }

  async function removeMember(slug: string, userId: string) {
    return await $fetch(`/api/me/organizations/${encodeURIComponent(slug)}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' })
  }

  async function fetchMemberProgress(slug: string) {
    return await $fetch<OrganizationMemberProgress[]>(`/api/me/organizations/${encodeURIComponent(slug)}/progress`)
  }

  async function fetchAllOrganizations() {
    return await $fetch<OrganizationSummary[]>('/api/admin/organizations')
  }

  async function createOrganization(name: string, ownerEmail: string) {
    return await $fetch<OrganizationDetail>('/api/admin/organizations', { method: 'POST', body: { name, ownerEmail } })
  }

  async function setSeats(slug: string, courseSlug: string, total: number) {
    return await $fetch<OrganizationSeat>(`/api/admin/organizations/${encodeURIComponent(slug)}/seats`, {
      method: 'PUT',
      body: { courseSlug, total },
    })
  }

  return {
    fetchMyOrganizations,
    fetchOrganization,
    inviteMember,
    acceptInvite,
    assignSeat,
    setTrainingDeadline,
    fetchOverdueTraining,
    fetchTeams,
    saveTeam,
    deleteTeam,
    assignTeam,
    fetchOrganizationAnalytics,
    downloadTrainingReport,
    fetchMyTraining,
    removeMember,
    fetchMemberProgress,
    fetchAllOrganizations,
    createOrganization,
    setSeats,
  }
}
