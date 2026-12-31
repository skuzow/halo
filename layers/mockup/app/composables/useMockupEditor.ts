import type { History } from '#layers/mockup/shared/domain/history';
import type { LookChange } from '#layers/mockup/shared/domain/look';
import type { NamedSource } from '#layers/mockup/shared/domain/source';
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
import {
  checkPixels,
  readScreenshot
} from '#layers/mockup/shared/domain/screenshot';
import type {
  EditorRefusal,
  HandedOffSource
} from '#layers/mockup/app/utils/handOffSource';
import {
  refuseHandedOffSource,
  takeEditorRefusal,
  takeHandedOffSource
} from '#layers/mockup/app/utils/handOffSource';
import { readShot } from '#layers/mockup/app/utils/readShot';
import { isNavigationFailure } from 'vue-router';

export type ReplaceRefusal =
  Exclude<ScreenshotReading, { kind: 'upload' }>['kind'] | EditorRefusal;

const nameUpload = (file: File): NamedSource => ({
  kind: 'upload',
  name: file.name
});

const openSource = (source: HandedOffSource) => {
  if (source.kind === 'upload')
    return { named: nameUpload(source.file), screenshot: source.file };

  const { address, colourScheme, screenshot } = source;
  const named: NamedSource = { kind: 'capture', name: address };

  return { named, address, frame: colourScheme, screenshot };
};

export const useMockupEditor = () => {
  const source = takeHandedOffSource();
  const opened = source && openSource(source);
  const localePath = useLocalePath();
  const namedSource = shallowRef<NamedSource>(
    opened?.named ?? { kind: 'upload', name: '' }
  );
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
    if (!opened) return;

    const reading = await readShot(opened.screenshot);

    if (!isMounted) {
      if (reading.kind === 'shot') release(reading);
      return;
    }

    if (reading.kind === 'unreadable') {
      refuseHandedOffSource('unreadable');
      const failure = await navigateTo(localePath('/'), { replace: true });
      if (isNavigationFailure(failure)) takeEditorRefusal();
      return;
    }

    shot.value = reading;
    history.value = reset(
      defaultLook(pickAccent(reading.palette), opened.address, opened.frame)
    );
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
    const isStale = () => !isMounted || attempt !== latestReplace;
    const screenshot = readScreenshot(file);

    if (screenshot.kind !== 'upload') {
      replaceRefusal.value = screenshot.kind;
      return;
    }

    const checked = await checkPixels(screenshot);

    if (isStale()) return;

    if (checked.kind !== 'upload') {
      replaceRefusal.value = checked.kind;
      return;
    }

    const reading = await readShot(file);

    if (reading.kind === 'unreadable') {
      if (!isStale()) replaceRefusal.value = 'unreadable';
      return;
    }

    if (isStale() || !history.value) {
      release(reading);
      return;
    }

    if (shot.value) release(shot.value);

    replaceRefusal.value = undefined;
    shot.value = reading;
    namedSource.value = nameUpload(file);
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
    namedSource,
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
