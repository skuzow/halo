import { hasHandedOffSource } from '#layers/mockup/app/utils/handOffSource';

export default defineNuxtRouteMiddleware(() => {
  if (!hasHandedOffSource()) {
    return navigateTo(useLocalePath()('/'), { replace: true });
  }
});
