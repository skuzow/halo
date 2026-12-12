<script lang="ts" setup>
const { bare = false, fill = false } = defineProps<{
  bare?: boolean;
  fill?: boolean;
}>();
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <slot v-if="bare" />
    <template v-else>
      <SiteHeader bordered />
      <main class="flex-[1_0_auto]" :class="{ 'flex flex-col': fill }">
        <slot />
      </main>
    </template>
    <SiteFooter class="mt-auto" />
  </div>
</template>
