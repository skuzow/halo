<script setup lang="ts">
import { ChevronLeft, Moon, Sun } from '@lucide/vue';
import { useMounted } from '@vueuse/core';
import type { CanvasName } from '#layers/mockup/shared/domain/look';
import { CANVAS_SIZES } from '#layers/mockup/shared/domain/look';

const { name, canvas } = defineProps<{ name: string; canvas: CanvasName }>();

const { t } = useI18n();
const colorMode = useColorMode();
const isMounted = useMounted();

const isDark = computed(() => !isMounted.value || colorMode.value !== 'light');

const switchTheme = () => {
  colorMode.preference = isDark.value ? 'light' : 'dark';
};

const size = computed(() => CANVAS_SIZES[canvas]);
</script>

<template>
  <header
    class="bg-card border-border flex min-h-15 flex-wrap items-center gap-2 border-b px-3 py-2.5 sm:px-4"
  >
    <UiButton as-child variant="ghost" size="icon">
      <NuxtLinkLocale to="/" :aria-label="t('editor.back')">
        <ChevronLeft />
      </NuxtLinkLocale>
    </UiButton>
    <SiteLogo :size="24" />
    <div class="flex min-w-0 flex-[1_1_160px] flex-col pl-2">
      <strong class="truncate text-sm/[18px] font-medium">{{ name }}</strong>
      <span class="text-muted-foreground text-xs/4">
        {{
          t('editor.canvasSummary', {
            name: t(`editor.canvas.${canvas}`),
            width: size.width,
            height: size.height
          })
        }}
      </span>
    </div>
    <UiButton
      variant="ghost"
      size="icon"
      :aria-label="isDark ? t('editor.lightTheme') : t('editor.darkTheme')"
      @click="switchTheme"
    >
      <Sun v-if="isDark" />
      <Moon v-else />
    </UiButton>
  </header>
</template>
