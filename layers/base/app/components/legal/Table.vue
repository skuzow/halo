<script lang="ts" setup>
const { caption, columns } = defineProps<{
  caption: string;
  columns: number;
}>();

const captionId = useId();
</script>

<template>
  <div
    role="region"
    :aria-labelledby="captionId"
    tabindex="0"
    class="focus-visible:outline-ring mt-1 mb-6 overflow-x-auto rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2"
  >
    <table
      :class="columns > 2 ? 'min-w-[480px]' : 'min-w-0'"
      class="[&_th]:text-faint [&_th]:border-input [&_td]:border-border [&_td:first-child]:text-foreground w-full border-collapse font-sans text-sm/[22px] tabular-nums [&_:is(th,td):last-child]:pr-0 [&_td]:border-b [&_td]:py-3 [&_td]:pr-4 [&_td]:align-top [&_td]:wrap-break-word [&_td:first-child]:font-medium [&_th]:border-b [&_th]:pr-4 [&_th]:pb-2 [&_th]:text-left [&_th]:align-bottom [&_th]:font-mono [&_th]:text-[11px]/4 [&_th]:font-medium [&_th]:tracking-[.06em] [&_th]:uppercase"
    >
      <caption :id="captionId" class="sr-only">
        {{
          caption
        }}
      </caption>
      <slot />
    </table>
  </div>
</template>
