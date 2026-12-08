import type { History } from '#layers/mockup/shared/domain/history';
import type { LookChange } from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';
import { pickAccent } from '#layers/mockup/shared/domain/accent';
import {
  change as changeLook,
  redo as redoLook,
  reset,
  undo as undoLook
} from '#layers/mockup/shared/domain/history';
import { defaultLook } from '#layers/mockup/shared/domain/look';
import type { ScreenshotReading } from '#layers/mockup/shared/domain/screenshot';
import { readScreenshot } from '#layers/mockup/shared/domain/screenshot';
import type { EditorRefusal } from '#layers/mockup/app/utils/handOffSource';
import {
  refuseHandedOffUpload,
  takeHandedOffUpload,
  withdrawEditorRefusal
} from '#layers/mockup/app/utils/handOffSource';
import { readShot } from '#layers/mockup/app/utils/readShot';
import { isNavigationFailure } from 'vue-router';

export type ReplaceRefusal =
  Exclude<ScreenshotReading, { kind: 'upload' }>['kind'] | EditorRefusal;

export const useMockupEditor = () => {
  const upload = takeHandedOffUpload();
  const localePath = useLocalePath();
  const name = ref(upload?.file.name ?? '');
  const shot = shallowRef<Shot>();
  const replaceRefusal = ref<ReplaceRefusal>();
  const history = shallowRef<History>();
  const look = computed(() => history.value?.present);
  const canUndo = computed(() => Boolean(history.value?.past.length));
  const canRedo = computed(() => Boolean(history.value?.future.length));
  let isMounted = true;
  let latestReplace = 0;

  const release = (reading: Shot) => reading.image.close();

  onMounted(async () => {
    if (!upload) return;

    const reading = await readShot(upload.file);

    if (!isMounted) {
      if (reading.kind === 'shot') release(reading);
      return;
    }

    if (reading.kind === 'unreadable') {
      refuseHandedOffUpload('unreadable');
      const failure = await navigateTo(localePath('/'), { replace: true });
      if (isNavigationFailure(failure)) withdrawEditorRefusal();
      return;
    }

    shot.value = reading;
    history.value = reset(defaultLook(pickAccent(reading.palette)));
  });

  const change = (...lookChange: LookChange) => {
    if (history.value)
      history.value = changeLook(history.value, ...lookChange, Date.now());
  };

  const undo = () => {
    if (history.value) history.value = undoLook(history.value);
  };

  const redo = () => {
    if (history.value) history.value = redoLook(history.value);
  };

  const replace = async (file: File) => {
    const attempt = ++latestReplace;
    const screenshot = readScreenshot(file);

    if (screenshot.kind !== 'upload') {
      replaceRefusal.value = screenshot.kind;
      return;
    }

    const reading = await readShot(file);
    const isStale = !isMounted || attempt !== latestReplace;

    if (reading.kind === 'unreadable') {
      if (!isStale) replaceRefusal.value = 'unreadable';
      return;
    }

    if (isStale || !history.value) {
      release(reading);
      return;
    }

    if (shot.value) release(shot.value);

    replaceRefusal.value = undefined;
    shot.value = reading;
    name.value = file.name;
    history.value = reset({
      ...history.value.present,
      accent: pickAccent(reading.palette)
    });
  };

  useHistoryShortcuts({ undo, redo });

  onBeforeUnmount(() => {
    isMounted = false;
    if (shot.value) release(shot.value);
  });

  return {
    name,
    shot,
    look,
    change,
    undo,
    redo,
    canUndo,
    canRedo,
    replace,
    replaceRefusal
  };
};
