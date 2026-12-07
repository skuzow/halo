<template>
  <div class="flex min-h-dvh flex-col">
    <SiteHeader />
    <main class="flex-[1_0_auto]">
      <slot />
    </main>
    <SiteFooter />
  </div>
</template>
