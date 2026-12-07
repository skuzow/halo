<script lang="ts" setup>
const { bordered = false } = defineProps<{ bordered?: boolean }>();
</script>

<template>
  <header :class="{ 'border-border border-b': bordered }">
    <div
      class="mx-auto box-border flex min-h-16 max-w-[1200px] items-center gap-6 px-6"
    >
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
