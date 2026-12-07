<script lang="ts" setup>
const { bordered = false } = defineProps<{ bordered?: boolean }>();
</script>

<template>
  <header :class="{ 'border-border border-b': bordered }">
    <div class="site-container flex min-h-16 items-center gap-6">
      <SiteLogo />
      <nav
        v-if="bordered"
        class="ml-auto flex gap-1"
        :aria-label="$t('site.nav')"
      >
        <UiButton as-child variant="ghost" size="sm">
          <NuxtLinkLocale to="/">{{ $t('site.open') }}</NuxtLinkLocale>
        </UiButton>
      </nav>
    </div>
  </header>
</template>
