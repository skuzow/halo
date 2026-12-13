<script setup lang="ts">
import { ChevronDown, Copy, Download } from '@lucide/vue';
import type { Ref } from 'vue';
import type { ExportSource } from '#layers/mockup/app/composables/useMockupExport';
import {
  EXPORT_FORMAT_NAMES,
  EXPORT_FORMATS,
  EXPORT_SCALES
} from '#layers/mockup/shared/domain/exportFile';

const { source } = defineProps<{ source: ExportSource }>();

const { t } = useI18n();

const headingId = useId();

const { format, scale, size, result, isExporting, download, copy } =
  useMockupExport(() => source);

const chooseFrom =
  <Option,>(options: Option[], chosen: Ref<Option>) =>
  (value: unknown) => {
    const choice = options.find((option) => option === value);

    if (choice !== undefined) chosen.value = choice;
  };

const chooseFormat = chooseFrom(EXPORT_FORMAT_NAMES, format);

const chooseScale = chooseFrom(EXPORT_SCALES, scale);
</script>

<template>
  <UiPopover>
    <UiPopoverTrigger as-child>
      <UiButton variant="default" :disabled="!source.look || !source.shot">
        <Download />
        {{ t('editor.export.open') }}
        <ChevronDown />
      </UiButton>
    </UiPopoverTrigger>
    <UiPopoverContent
      :portal="false"
      align="end"
      :collision-padding="16"
      :aria-labelledby="headingId"
      class="w-[calc(100vw-32px)] sm:w-[340px]"
    >
      <h2
        :id="headingId"
        class="text-muted-foreground m-0 font-sans text-[11px]/4 font-semibold tracking-[.06em] uppercase"
      >
        {{ t('editor.export.title') }}
      </h2>
      <div class="flex flex-wrap gap-2">
        <UiToggleGroup
          type="single"
          :aria-label="t('editor.export.format')"
          :model-value="format"
          class="flex-[3_1_160px]"
          @update:model-value="chooseFormat"
        >
          <UiToggleGroupItem
            v-for="option in EXPORT_FORMAT_NAMES"
            :key="option"
            :value="option"
          >
            {{ EXPORT_FORMATS[option].label }}
          </UiToggleGroupItem>
        </UiToggleGroup>
        <UiToggleGroup
          type="single"
          :aria-label="t('editor.export.scale')"
          :model-value="scale"
          class="flex-[2_1_110px]"
          @update:model-value="chooseScale"
        >
          <UiToggleGroupItem
            v-for="option in EXPORT_SCALES"
            :key="option"
            :value="option"
          >
            {{ option }}×
          </UiToggleGroupItem>
        </UiToggleGroup>
      </div>
      <div class="flex gap-2">
        <UiButton
          variant="default"
          size="lg"
          class="flex-1"
          :disabled="isExporting"
          @click="download"
        >
          <Download />
          {{
            t('editor.export.download', {
              format: EXPORT_FORMATS[format].label
            })
          }}
        </UiButton>
        <UiButton
          variant="secondary"
          size="icon-lg"
          :aria-label="t('editor.export.copy')"
          :disabled="isExporting"
          @click="copy"
        >
          <Copy />
        </UiButton>
      </div>
      <output
        role="status"
        class="block text-center"
        :class="
          result === 'copied'
            ? 'text-foreground text-[13px]/5'
            : result
              ? 'text-destructive text-[13px]/5'
              : 'text-muted-foreground font-mono text-xs/5 font-medium tabular-nums'
        "
      >
        {{
          result
            ? t(`editor.export.${result}`)
            : t('editor.export.size', {
                width: size.width,
                height: size.height
              })
        }}
      </output>
    </UiPopoverContent>
  </UiPopover>
</template>
