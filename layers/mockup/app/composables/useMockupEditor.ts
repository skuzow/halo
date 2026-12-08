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
import {
  refuseHandedOffUpload,
  takeHandedOffUpload
} from '#layers/mockup/app/utils/handOffSource';
import { readShot } from '#layers/mockup/app/utils/readShot';

export const useMockupEditor = () => {
  const upload = takeHandedOffUpload();
  const localePath = useLocalePath();
  const shot = shallowRef<Shot>();
  const history = shallowRef<History>();
  const look = computed(() => history.value?.present);
  const canUndo = computed(() => Boolean(history.value?.past.length));
  const canRedo = computed(() => Boolean(history.value?.future.length));
  let open = true;

  const release = (reading: Shot) => reading.image.close();

  onMounted(async () => {
    if (!upload) return;

    const reading = await readShot(upload.file);

    if (reading.kind === 'unreadable') {
      refuseHandedOffUpload('unreadable');
      await navigateTo(localePath('/'), { replace: true });
      return;
    }

    if (!open) {
      release(reading);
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

  useHistoryShortcuts({ undo, redo });

  onBeforeUnmount(() => {
    open = false;
    if (shot.value) release(shot.value);
  });

  return {
    name: upload?.file.name ?? '',
    shot,
    look,
    change,
    undo,
    redo,
    canUndo,
    canRedo
  };
};
