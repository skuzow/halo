<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue';
import { ArrowRight, Link } from '@lucide/vue';
import type { HandOffOutcome } from '#layers/mockup/app/utils/handOffSource';
import { handOffSource } from '#layers/mockup/app/utils/handOffSource';
import { readWebAddress } from '#layers/mockup/shared/domain/webAddress';

type Status =
  | { tone: 'error'; key: 'create.empty' | 'create.invalid' }
  | { tone: 'info'; key: `create.${HandOffOutcome}` };

const SAMPLES = ['skuz.link', 'vuejs.org', 'shadcn-vue.com'];

const { t } = useI18n();

const address = ref('');
const status = ref<Status>();
const field = useTemplateRef<ComponentPublicInstance>('field');

watch(address, () => {
  status.value = undefined;
});

const statusFor = (typed: string): Status => {
  const reading = readWebAddress(typed);

  if (reading.kind === 'empty') {
    return { tone: 'error', key: 'create.empty' };
  }

  if (reading.kind === 'invalid') {
    return { tone: 'error', key: 'create.invalid' };
  }

  const outcome = handOffSource(reading.href);

  return { tone: 'info', key: `create.${outcome}` as const };
};

const generate = () => {
  status.value = statusFor(address.value);

  if (status.value.key === 'create.empty') {
    (field.value?.$el as HTMLInputElement | undefined)?.focus();
  }
};
</script>

<template>
  <form
    :aria-label="t('create.form')"
    novalidate
    class="mx-auto grid w-full max-w-[760px] gap-3 px-6"
    @submit.prevent="generate"
  >
    <UiInputGroup size="lg">
      <UiInputGroupAddon>
        <Link />
      </UiInputGroupAddon>
      <UiInputGroupInput
        ref="field"
        v-model="address"
        type="text"
        inputmode="url"
        autocomplete="url"
        :aria-label="t('create.field')"
        :placeholder="t('create.placeholder')"
        :aria-invalid="status?.tone === 'error' || undefined"
      />
      <UiButton type="submit" variant="default" size="lg">
        {{ t('create.generate') }}
        <ArrowRight />
      </UiButton>
    </UiInputGroup>
    <p
      role="status"
      :class="[
        'min-h-5 text-center text-sm/5',
        status?.tone === 'error' ? 'text-destructive' : 'text-prose'
      ]"
    >
      {{ status ? t(status.key) : '' }}
    </p>
    <div class="flex flex-wrap items-center justify-center gap-2">
      <span class="text-prose text-sm/5">{{ t('create.samples') }}</span>
      <UiButton
        v-for="sample in SAMPLES"
        :key="sample"
        type="button"
        variant="secondary"
        size="sm"
        @click="address = sample"
      >
        {{ sample }}
      </UiButton>
    </div>
  </form>
</template>
