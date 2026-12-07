<script lang="ts" setup>
const year = new Date().getFullYear();

const route = useRoute();
const localePath = useLocalePath();
</script>

<template>
  <footer class="border-border border-t">
    <div class="mx-auto box-border max-w-[1200px] px-6">
      <div class="flex flex-wrap items-center justify-between gap-4 pt-6 pb-5">
        <div class="flex flex-wrap items-center gap-3">
          <SiteLogo :size="24" />
          <span class="text-muted-foreground text-[13px]/5">
            {{ $t('site.tagline') }}
          </span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <LanguageSwitch />
          <ThemeSwitch />
          <UiButton as-child variant="ghost" size="icon-sm">
            <a
              href="https://github.com/skuzow/halo"
              :aria-label="$t('site.github')"
              :title="$t('site.github')"
            >
              <GithubIcon />
            </a>
          </UiButton>
        </div>
      </div>
      <div
        class="border-border flex flex-wrap items-center justify-between gap-4 border-t pt-4 pb-6"
      >
        <span class="text-muted-foreground text-[13px]/5">
          {{ $t('site.copyright', { year }) }}
        </span>
        <nav class="flex flex-wrap gap-5" :aria-label="$t('site.footerNav')">
          <NuxtLinkLocale
            v-for="document in legalDocuments"
            :key="document.to"
            :to="document.to"
            :aria-current="
              route.path === localePath(document.to) ? 'page' : undefined
            "
            class="text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground focus-visible:outline-ring rounded-[6px] text-[13px]/5 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {{ $t(`legal.${document.key}.link`) }}
          </NuxtLinkLocale>
        </nav>
      </div>
    </div>
  </footer>
</template>
