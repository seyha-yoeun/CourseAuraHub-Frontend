<template>
  <div class="flex flex-wrap items-center gap-2.5">
    <NuxtLink
      v-if="!auth.isAuthenticated"
      :to="{ path: '/auth/login', query: { redirect: route.fullPath } }"
      :class="[base, idle]"
    >
      <UserPlus :size="15" aria-hidden="true" /> {{ t('Follow') }}
    </NuxtLink>
    <button
      v-else
      type="button"
      :class="[base, status?.following ? active : idle]"
      :aria-pressed="Boolean(status?.following)"
      :disabled="busy || !status"
      @click="toggle"
      @mouseenter="hovering = true"
      @mouseleave="hovering = false"
      @focus="hovering = true"
      @blur="hovering = false"
    >
      <Loader2 v-if="busy" :size="15" class="animate-spin" aria-hidden="true" />
      <UserCheck v-else-if="status?.following" :size="15" aria-hidden="true" />
      <UserPlus v-else :size="15" aria-hidden="true" />
      <template v-if="status?.following">{{ hovering ? t('Unfollow') : t('Following') }}</template>
      <template v-else>{{ t('Follow') }}</template>
    </button>
    <span v-if="status" class="text-xs text-white/50 tabular-nums light:text-slate-500" aria-live="polite">
      {{ status.followers === 1 ? t('1 follower') : t('{count} followers', { count: status.followers.toLocaleString() }) }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { Loader2, UserCheck, UserPlus } from 'lucide-vue-next'
import type { FollowStatus } from '~/types/follow'
import { useAppToast } from '~/composables/useAppToast'
import { useInstructorFollow } from '~/composables/useInstructorFollow'
import { getErrorMessage } from '~/utils/apiError'

/** Follow or unfollow an instructor, with their follower count. Signed out, it leads to sign-in and back. */
const props = defineProps<{ handle: string, name: string }>()

const { t } = useT()
const auth = useAuth()
const route = useRoute()
const toast = useAppToast()
const { fetchStatus, follow, unfollow } = useInstructorFollow()

const status = ref<FollowStatus | null>(null)
const busy = ref(false)
const hovering = ref(false)

const base = 'inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-xs font-semibold no-underline transition-colors disabled:cursor-wait disabled:opacity-60'
const idle = 'border-brand-500/40 bg-brand-500 text-white hover:bg-brand-600'
const active = 'border-white/15 bg-white/5 text-slate-100 hover:border-rose-400/40 hover:bg-rose-400/10 hover:text-rose-200 light:border-slate-300 light:bg-white light:text-slate-700 light:hover:border-rose-300 light:hover:bg-rose-50 light:hover:text-rose-700'

async function load() {
  try {
    status.value = await fetchStatus(props.handle)
  } catch {
    // The count is a nice-to-have; the profile still works without it
    status.value = null
  }
}

onMounted(load)
watch(() => props.handle, load)
// Signing in elsewhere in the app shows whether they already follow
watch(() => auth.isAuthenticated, load)

async function toggle() {
  if (!status.value || busy.value) return
  const wasFollowing = status.value.following
  busy.value = true
  try {
    status.value = wasFollowing ? await unfollow(props.handle) : await follow(props.handle)
    if (!wasFollowing) {
      toast.success(t('Following {name}', { name: props.name }), t('You\'ll hear when they publish a course or schedule a live class.'))
    }
  } catch (err) {
    toast.error(wasFollowing ? t('Not unfollowed') : t('Not followed'), getErrorMessage(err, t('Please try again.')))
  } finally {
    busy.value = false
  }
}
</script>
