<template>
  <div class="flex flex-col gap-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 :class="pageTitle">Support Inbox</h1>
        <p :class="pageSubtitle">Conversations learners and instructors started with the team. Any admin can answer.</p>
      </div>
      <div class="flex gap-1 rounded-xl border border-white/10 bg-white/4 p-1 light:border-slate-200 light:bg-slate-100" role="tablist" aria-label="Status">
        <button
          v-for="tab in tabs"
          :key="tab"
          type="button"
          role="tab"
          :aria-selected="status === tab"
          class="cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors"
          :class="status === tab ? 'bg-brand-500 text-white' : 'text-white/60 hover:text-white light:text-slate-600 light:hover:text-slate-900'"
          @click="setStatus(tab)"
        >{{ tab }}</button>
      </div>
    </div>

    <div v-if="pending" class="flex flex-col gap-2">
      <div v-for="n in 5" :key="n" class="h-16 animate-pulse rounded-[18px] bg-white/5 light:bg-slate-100" />
    </div>
    <p v-else-if="error" :class="emptyBox">{{ getErrorMessage(error, 'Unable to load support conversations') }}</p>
    <p v-else-if="!data?.items.length" :class="emptyBox">{{ status === 'open' ? 'No open support conversations.' : 'No closed support conversations yet.' }}</p>

    <ul v-else class="flex flex-col gap-2">
      <li v-for="thread in data.items" :key="thread.id">
        <NuxtLink
          :to="`/admin/chat/support/${thread.id}`"
          class="flex items-center gap-4 rounded-[18px] border border-white/10 bg-white/5 p-4 no-underline transition-colors hover:border-brand-500/40 light:border-slate-200 light:bg-white"
        >
          <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-amber-300 light:bg-amber-50 light:text-amber-700">
            <LifeBuoy :size="18" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[13px] font-semibold text-slate-100 light:text-slate-900">
              {{ thread.requester?.name ?? 'Deleted user' }}
              <span v-if="thread.requester" class="font-normal text-white/45 light:text-slate-500">· {{ thread.requester.email }}</span>
            </p>
            <p class="truncate text-xs text-white/55 light:text-slate-600">
              <template v-if="thread.lastMessage">
                <span v-if="thread.lastMessage.sender">{{ thread.lastMessage.sender.name }}: </span>{{ thread.lastMessage.preview }}
              </template>
              <template v-else>No messages yet</template>
            </p>
          </div>
          <span class="shrink-0 text-[11px] text-white/40 light:text-slate-400">{{ formatTimeAgo(thread.lastActivityAt) }}</span>
        </NuxtLink>
      </li>
    </ul>

    <div v-if="totalPages > 1" class="flex items-center justify-end gap-3 text-xs text-white/45 light:text-slate-500">
      <button type="button" :class="pagerButton" :disabled="page === 0" @click="page -= 1">Previous</button>
      <span>Page {{ page + 1 }} of {{ totalPages }}</span>
      <button type="button" :class="pagerButton" :disabled="page + 1 >= totalPages" @click="page += 1">Next</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { LifeBuoy } from 'lucide-vue-next'
import { useChatApi } from '~/composables/useChatApi'
import { getErrorMessage } from '~/utils/apiError'
import { formatTimeAgo } from '~/utils/dateTime'
import { emptyBox, pageSubtitle, pageTitle, pagerButton } from '~/utils/ui'

definePageMeta({ requiresAdmin: true })
useHead({ title: 'Support Inbox' })

const PAGE_SIZE = 20
const tabs = ['open', 'closed'] as const
const api = useChatApi()
const status = ref<'open' | 'closed'>('open')
const page = ref(0)

const { data, pending, error } = await useAsyncData(
  'admin-chat-support',
  () => api.supportThreads(status.value, page.value, PAGE_SIZE),
  { server: false, watch: [status, page] },
)

const totalPages = computed(() => Math.ceil((data.value?.total ?? 0) / PAGE_SIZE))

function setStatus(value: 'open' | 'closed') {
  status.value = value
  page.value = 0
}
</script>
