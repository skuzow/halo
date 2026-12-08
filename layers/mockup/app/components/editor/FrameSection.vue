<script setup lang="ts">
import type {
  FrameName,
  Look,
  LookChange
} from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';

const { look } = defineProps<{ look: Look; shot: Shot }>();

const emit = defineEmits<{ change: LookChange }>();

const { t } = useI18n();

const MAX_RADIUS = 24;

const FRAMES: FrameName[] = ['dark', 'light', 'plain'];

const chooseFrame = (value: unknown) => {
  const frame = FRAMES.find((name) => name === value);

  if (frame) emit('change', 'frame', frame);
};

const addressId = useId();

const changeAddress = (value: string | number) => {
  emit('change', 'address', String(value));
};

const changeRadius = (value: number[] | undefined) => {
  const [radius] = value ?? [];

  if (radius !== undefined) emit('change', 'radius', radius);
};
</script>

<template>
  <EditorInspectorSection :title="t('editor.section.frame')">
    <UiToggleGroup
      type="single"
      :aria-label="t('editor.frame.kind')"
      :model-value="look.frame"
      class="w-full"
      @update:model-value="chooseFrame"
    >
      <UiToggleGroupItem v-for="frame in FRAMES" :key="frame" :value="frame">
        {{ t(`editor.frame.kinds.${frame}`) }}
      </UiToggleGroupItem>
    </UiToggleGroup>
    <div class="grid gap-2">
      <UiLabel :for="addressId">{{ t('editor.frame.address') }}</UiLabel>
      <UiInput
        :id="addressId"
        :model-value="look.address"
        :placeholder="t('editor.frame.addressPlaceholder')"
        type="text"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        class="font-mono text-[13px]"
        @update:model-value="changeAddress"
      />
    </div>
    <UiSlider
      :model-value="[look.radius]"
      :min="0"
      :max="MAX_RADIUS"
      :step="1"
      :label="t('editor.frame.radius')"
      :display="t('editor.frame.pixels', { value: look.radius })"
      @update:model-value="changeRadius"
    />
  </EditorInspectorSection>
</template>
