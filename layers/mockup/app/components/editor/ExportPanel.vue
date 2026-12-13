<script setup lang="ts">
import { ChevronDown, Download } from '@lucide/vue';
import type { Look } from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';
import { EXPORT_SCALES } from '#layers/mockup/shared/domain/exportFile';

const props = defineProps<{
  name: string;
  look?: Look;
  shot?: Shot;
}>();

const { t } = useI18n();

const headingId = useId();

const { scale, size, result, isExporting, download } = useMockupExport(
  () => props
);

const chooseScale = (value: unknown) => {
  const choice = EXPORT_SCALES.find((option) => option === value);

  if (choice) scale.value = choice;
};
</script>

<template>
  <UiPopover>
    <UiPopoverTrigger as-child>
      <UiButton variant="default" :disabled="!props.look || !props.shot">
        <Download />
        {{ t('editor.export.open') }}
        <ChevronDown />
      </UiButton>
    </UiPopoverTrigger>
    <UiPopoverContent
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
          model-value="png"
          class="flex-[3_1_160px]"
        >
          <UiToggleGroupItem value="png">PNG</UiToggleGroupItem>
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
      <UiButton
        variant="default"
        size="lg"
        :disabled="isExporting"
        @click="download"
      >
        <Download />
        {{ t('editor.export.download', { format: 'PNG' }) }}
      </UiButton>
      <p
        role="status"
        class="m-0 text-center"
        :class="
          result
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
      </p>
    </UiPopoverContent>
  </UiPopover>
</template>
