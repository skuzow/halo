<script setup lang="ts">
import { Check, CircleAlert, Globe } from '@lucide/vue';
import type { Status } from '#layers/mockup/app/composables/useCreateCapture';

const props = defineProps<{ id: string; status: Status | undefined }>();

const { t } = useI18n();

const LOOKS = {
  info: 'bg-secondary text-foreground shadow-raised sheen animate-in fade-in slide-in-from-top-1 motion-reduce:slide-in-from-top-0 rounded-md pr-3.5 pl-3 font-medium duration-240 ease-[cubic-bezier(.2,0,0,1)] [&>svg]:text-muted-foreground',
  error: 'text-destructive'
} satisfies Record<Status['tone'], string>;

const ICON_CLASSES = 'mr-2 inline-block size-4 align-[-3px]';

const icon = computed(() => {
  if (props.status?.tone === 'error') return CircleAlert;

  return props.status?.key === 'create.openingEditor' ? Check : Globe;
});

const wait = computed(() =>
  props.status?.tone === 'info' ? props.status.wait : undefined
);
</script>

<template>
  <div
    data-slot="status-line"
    class="grid min-h-8 items-start justify-items-center text-center text-[13px]/5 *:col-start-1 *:row-start-1 *:min-w-0 max-[560px]:min-h-13"
  >
    <p :class="['text-prose', props.status && 'invisible']">
      <slot />
    </p>
    <div
      data-slot="status-message"
      :data-tone="props.status?.tone"
      :class="[
        'max-w-full py-1.5 text-balance',
        props.status && LOOKS[props.status.tone]
      ]"
    >
      <CreateBusyRing v-if="wait" :wait="wait" :class="ICON_CLASSES" />
      <component :is="icon" v-else-if="props.status" :class="ICON_CLASSES" />
      <output :id="props.id" aria-live="polite">{{
        props.status ? t(props.status.key) : ''
      }}</output>
    </div>
  </div>
</template>
