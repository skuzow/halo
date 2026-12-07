export const useIsCurrentPath = () => {
  const route = useRoute();
  const localePath = useLocalePath();

  return (path: string) => route.path === localePath(path);
};
