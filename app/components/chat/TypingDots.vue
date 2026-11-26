<template>
  <span class="inline-flex items-center" :class="small ? 'gap-0.5' : 'gap-1'" aria-hidden="true">
    <span
      v-for="n in 3"
      :key="n"
      class="chat-typing-dot rounded-full bg-current"
      :class="small ? 'size-1' : 'size-1.75'"
      :style="{ animationDelay: `${(n - 1) * 160}ms` }"
    />
  </span>
</template>

<script setup lang="ts">
/** Three dots bouncing in turn: someone is typing. Decorative; say who is typing in text next to it. */
withDefaults(defineProps<{
  small?: boolean
}>(), {
  small: false,
})
</script>
