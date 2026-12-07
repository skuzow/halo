<script lang="ts" setup>
import { Monitor, Moon, Sun } from '@lucide/vue';
import { useMounted } from '@vueuse/core';
import type { AcceptableValue } from 'reka-ui';

const themes = [
  { value: 'system', icon: Monitor },
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon }
] as const;

const colorMode = useColorMode();

const isMounted = useMounted();
const selectedTheme = computed(() =>
  isMounted.value ? colorMode.preference : null
);

const isTheme = (value: AcceptableValue | AcceptableValue[]) =>
  themes.some((theme) => theme.value === value);

const chooseTheme = (value: AcceptableValue | AcceptableValue[]) => {
  if (isTheme(value)) colorMode.preference = String(value);
};
</script>

<template>
  <UiToggleGroup
    type="single"
    variant="outline"
    size="sm"
    :aria-label="$t('theme.label')"
    :model-value="selectedTheme"
    @update:model-value="chooseTheme"
  >
    <UiToggleGroupItem
      v-for="theme in themes"
      :key="theme.value"
      :value="theme.value"
      :aria-label="$t(`theme.${theme.value}`)"
      :title="$t(`theme.${theme.value}`)"
      class="w-[30px] px-0"
    >
      <component :is="theme.icon" />
    </UiToggleGroupItem>
  </UiToggleGroup>
</template>
