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
      <CircleAlert
        v-if="props.status?.tone === 'error'"
        :class="ICON_CLASSES"
      />
      <CreateBusyRing
        v-else-if="props.status?.kind === 'retrying'"
        :wait="props.status.wait"
        :class="ICON_CLASSES"
      />
      <Check
        v-else-if="props.status?.kind === 'openingEditor'"
        :class="ICON_CLASSES"
      />
      <Globe v-else-if="props.status" :class="ICON_CLASSES" />
      <output :id="props.id" aria-live="polite">{{
        props.status ? t(`create.${props.status.kind}`) : ''
      }}</output>
    </div>
  </div>
</template>
