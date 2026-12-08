import type { Look, LookChange } from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';
import { pickAccent } from '#layers/mockup/shared/domain/accent';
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
  const look = ref<Look>();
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
    look.value = defaultLook(pickAccent(reading.palette));
  });

  const change = (...[key, value]: LookChange) => {
    if (look.value) look.value = { ...look.value, [key]: value };
  };

  onBeforeUnmount(() => {
    open = false;
    if (shot.value) release(shot.value);
  });

  return { name: upload?.file.name ?? '', shot, look, change };
};
