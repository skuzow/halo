import { hasHandedOffUpload } from '#layers/mockup/app/utils/handOffSource';

export default defineNuxtRouteMiddleware(() => {
  if (!hasHandedOffUpload()) {
    return navigateTo(useLocalePath()('/'), { replace: true });
  }
});
