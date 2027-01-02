<script lang="ts" setup>
import type { LegalDocumentVersion } from '../../types/legal';

const { documentKey, updated, versions } = defineProps<{
  documentKey: string;
  updated: string;
  versions: Record<string, LegalDocumentVersion>;
}>();

const { legal } = useAppConfig();
const { locale, t } = useI18n();
const isCurrentPath = useIsCurrentPath();

const titleId = useId();

const title = computed(() => t(`legal.${documentKey}.title`));

usePageHead({
  title: () => title.value,
  description: () => t(`legal.${documentKey}.description`)
});

const version = computed(() => versions[locale.value]);
const sections = computed(() => version.value?.sections ?? []);

const documents = computed(() =>
  legal.documents.map(({ to, key }) => ({
    to,
    key,
    current: isCurrentPath(to)
  }))
);

const revealFocusedLink = ({ currentTarget }: FocusEvent) => {
  const link = currentTarget as HTMLElement;
  if (!link.matches(':focus-visible')) return;

  link.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};

const currentSectionId = ref<string>();

const markSection = (id: string) => {
  currentSectionId.value = id;
};

onMounted(() => {
  const visibleHeadings = new Set<Element>();

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) visibleHeadings.add(target);
        else visibleHeadings.delete(target);
      });
      const topmost = [...visibleHeadings].sort(
        (first, second) =>
          first.getBoundingClientRect().top - second.getBoundingClientRect().top
      )[0];
      if (topmost) markSection(topmost.id);
    },
    { rootMargin: '0px 0px -70% 0px' }
  );

  sections.value.forEach(({ id }) => {
    const heading = document.getElementById(id);
    if (heading) observer.observe(heading);
  });

  onBeforeUnmount(() => observer.disconnect());
});
</script>

<template>
  <div
    class="site-container grid grid-cols-[minmax(0,640px)] justify-center pt-8 pb-24 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,640px)_minmax(0,1fr)] min-[1100px]:gap-x-12 min-[1100px]:pt-12"
  >
    <article :aria-labelledby="titleId" class="min-[1100px]:col-start-2">
      <nav
        :aria-label="$t('legal.documents')"
        class="border-border mb-12 flow-root h-10 border-b"
      >
        <ul
          class="-m-1 flex h-[calc(100%+--spacing(2))] scroll-px-1 [scrollbar-width:none] gap-5 overflow-x-auto p-1"
        >
          <li v-for="document in documents" :key="document.to" class="flex">
            <NuxtLinkLocale
              :to="document.to"
              :aria-current="document.current ? 'page' : undefined"
              class="text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground focus-ring relative flex items-center text-[13px]/4 whitespace-nowrap focus-visible:rounded-[4px] aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-0 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-px aria-[current=page]:after:rounded-[2px] aria-[current=page]:after:bg-current"
              @focus="revealFocusedLink"
            >
              {{ $t(`legal.${document.key}.title`) }}
            </NuxtLinkLocale>
          </li>
        </ul>
      </nav>

      <header class="mb-2 grid gap-3">
        <h1 :id="titleId" class="text-page-title text-foreground">
          {{ title }}
        </h1>
        <i18n-t
          keypath="legal.updated"
          tag="p"
          class="text-faint font-mono text-xs/4 font-medium tracking-[.06em] uppercase"
        >
          <template #date>
            <time :datetime="updated">
              {{
                $d(new Date(updated), { dateStyle: 'long', timeZone: 'UTC' })
              }}
            </time>
          </template>
        </i18n-t>
        <p
          v-if="locale !== legal.bindingLocale"
          class="bg-secondary/60 text-muted-foreground mt-3 rounded-md px-4 py-3 text-sm/[22px] shadow-[inset_0_0_0_1px_var(--border)]"
        >
          {{ $t('legal.translation') }}
        </p>
      </header>

      <div
        class="text-prose [&_:is(p,li,td)_a]:focus-ring [&_:is(p,li,td)_a]:text-foreground [&_:is(p,li,td)_a]:decoration-foreground/35 [&_:is(p,li,td)_a:hover]:decoration-foreground [&_li]:marker:text-faint [&_strong]:text-foreground [&_h3]:text-foreground [&_code]:bg-secondary [&_code]:text-foreground font-sans text-base/[27px] [&_:is(p,li,td)_a]:underline [&_:is(p,li,td)_a]:decoration-1 [&_:is(p,li,td)_a]:underline-offset-4 [&_code]:rounded-[7px] [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[13px]/5 [&_code]:whitespace-nowrap [&_h2+h3]:mt-0 [&_h3]:mt-7 [&_h3]:mb-2 [&_h3]:text-base/6 [&_h3]:font-semibold [&_li]:mb-2 [&_li]:pl-1 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-4 [&_p]:text-pretty [&_strong]:font-semibold [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5"
      >
        <component :is="version?.default" />
      </div>
    </article>

    <nav
      v-if="sections.length >= 3"
      :aria-label="$t('legal.index')"
      class="sticky top-8 hidden w-[200px] self-start justify-self-end pt-32 min-[1100px]:col-start-1 min-[1100px]:row-start-1 min-[1100px]:block"
    >
      <p
        aria-hidden="true"
        class="text-muted-foreground mb-3 text-xs/4 font-medium"
      >
        {{ $t('legal.index') }}
      </p>
      <ol class="border-border border-l">
        <li v-for="section in sections" :key="section.id">
          <a
            :href="`#${section.id}`"
            :aria-current="
              currentSectionId === section.id ? 'location' : undefined
            "
            class="text-muted-foreground hover:text-foreground aria-[current=location]:text-foreground aria-[current=location]:border-foreground focus-ring -ml-px flex gap-2.5 border-l border-transparent py-[5px] pl-3 text-[13px]/[18px] focus-visible:rounded-[4px]"
            @click="markSection(section.id)"
          >
            <span class="text-faint font-mono text-[11px]/[18px] font-medium">
              {{ section.number }}
            </span>
            {{ section.title }}
          </a>
        </li>
      </ol>
    </nav>
  </div>
</template>
