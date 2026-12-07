<script lang="ts" setup>
import { ChevronDown, Languages } from '@lucide/vue';
import type { AcceptableValue } from 'reka-ui';

const { locale, locales } = useI18n();
const switchLocalePath = useSwitchLocalePath();

const languages = computed(() =>
  locales.value.map((language) => ({
    code: language.code,
    name: language.name ?? language.code,
    shortcut: language.code.toUpperCase()
  }))
);

const currentLanguage = computed(
  () =>
    languages.value.find((language) => language.code === locale.value) ??
    languages.value[0]!
);

const chooseLanguage = async (code: AcceptableValue) => {
  const language = languages.value.find((language) => language.code === code);
  if (!language || language.code === locale.value) return;

  await navigateTo(switchLocalePath(language.code));
};
</script>

<template>
  <UiDropdownMenu>
    <UiDropdownMenuTrigger as-child>
      <UiButton
        variant="outline"
        size="sm"
        class="group"
        :aria-label="`${$t('language.label')}: ${currentLanguage.name}`"
      >
        <Languages />
        {{ currentLanguage.name }}
        <ChevronDown
          class="transition-transform duration-150 ease-[cubic-bezier(.2,0,0,1)] group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </UiButton>
    </UiDropdownMenuTrigger>
    <UiDropdownMenuContent
      side="top"
      align="end"
      class="min-w-[200px]"
      :aria-label="$t('language.label')"
    >
      <UiDropdownMenuLabel aria-hidden="true">
        {{ $t('language.label') }}
      </UiDropdownMenuLabel>
      <UiDropdownMenuRadioGroup
        :model-value="locale"
        @update:model-value="chooseLanguage"
      >
        <UiDropdownMenuRadioItem
          v-for="language in languages"
          :key="language.code"
          :value="language.code"
        >
          <span class="flex-1" :lang="language.code">{{ language.name }}</span>
          <UiDropdownMenuShortcut>{{
            language.shortcut
          }}</UiDropdownMenuShortcut>
        </UiDropdownMenuRadioItem>
      </UiDropdownMenuRadioGroup>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
