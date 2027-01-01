import { isNavigationFailure } from 'vue-router';
import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import type { ColourScheme } from '#layers/capture/shared/domain/colourScheme';
import type { WebAddressRefusal } from '#layers/capture/shared/domain/webAddress';
import type {
  ScreenshotReading,
  ScreenshotRefusal
} from '#layers/mockup/shared/domain/screenshot';
import type { Upload } from '#layers/mockup/shared/domain/source';
import type {
  EditorRefusal,
  FinishedCapture,
  HandedOffSource
} from '#layers/mockup/app/utils/handOffSource';
import { requestCapture } from '#layers/capture/app/utils/requestCapture';
import { tidyWebAddress } from '#layers/capture/shared/domain/webAddress';
import { checkPixels } from '#layers/mockup/shared/domain/screenshot';
import { decodeImage } from '#layers/mockup/app/utils/decodeImage';
import {
  dropHandedOffSource,
  handOffSource,
  hasHandedOffSource,
  takeEditorRefusal
} from '#layers/mockup/app/utils/handOffSource';

export type Refusal = WebAddressRefusal | ScreenshotRefusal;

type AddressProblem = WebAddressRefusal['kind'] | CaptureFailure;

type ImageProblem = ScreenshotRefusal['kind'] | EditorRefusal;

type Problem = AddressProblem | ImageProblem;

const IMAGE_PROBLEMS = {
  wrongType: true,
  tooLarge: true,
  tooManyPixels: true,
  unreadable: true
} satisfies Record<ImageProblem, true>;

type Try = 'capturing' | 'secondTry';

type Phase =
  | { kind: Try | 'stillOpening' | 'openingEditor' }
  | { kind: 'retrying'; wait: number };

const SLOW_PAGE_DELAY = 8000;

export type Status =
  | { tone: 'error'; kind: Problem; about: 'address' | 'image' }
  | ({ tone: 'info' } & Phase);

type UploadReading = ScreenshotReading | { kind: EditorRefusal };

const checkUpload = async (upload: Upload): Promise<UploadReading> => {
  const checked = await checkPixels(upload);

  if (checked.kind !== 'upload') return checked;

  const image = await decodeImage(checked.file);

  if (!image) return { kind: 'unreadable' };

  image.close();

  return checked;
};

export const useCreateCapture = () => {
  const localePath = useLocalePath();
  const router = useRouter();

  const runningCapture = shallowRef<AbortController>();
  const isCapturing = computed(() => runningCapture.value !== undefined);
  const status = ref<Status>();
  const isAddressRefused = computed(
    () => status.value?.tone === 'error' && status.value.about === 'address'
  );
  let finishedCapture: FinishedCapture | undefined;

  let uploadCheck: Promise<UploadReading> | undefined;

  const showProblem = (kind: Problem) => {
    status.value = {
      tone: 'error',
      kind,
      about: kind in IMAGE_PROBLEMS ? 'image' : 'address'
    };
  };

  const showPhase = (phase: Phase) => {
    status.value = { tone: 'info', ...phase };
  };

  const dropUploadCheck = () => {
    uploadCheck = undefined;
  };

  const refuse = (kind: Refusal['kind']) => {
    dropUploadCheck();
    showProblem(kind);
  };

  const editorRefusal = takeEditorRefusal();
  if (editorRefusal) showProblem(editorRefusal);

  const dropPendingCapture = () => {
    runningCapture.value?.abort();
    runningCapture.value = undefined;
    status.value = undefined;
    if (finishedCapture) dropHandedOffSource(finishedCapture);
  };

  const dropPendingSource = () => {
    dropUploadCheck();
    dropPendingCapture();
  };

  const isEditor = (path: string) => path === localePath('/editor');

  const waitForUploadCheck = async () => {
    while (uploadCheck) await uploadCheck;
  };

  const stopGuardingEditor = router.beforeResolve(async (to) => {
    if (!isEditor(to.path)) return true;

    await waitForUploadCheck();

    return hasHandedOffSource();
  });

  onBeforeRouteLeave((to) => {
    if (!isEditor(to.path)) dropPendingSource();
  });

  onBeforeUnmount(() => {
    stopGuardingEditor();
    dropUploadCheck();
    runningCapture.value?.abort();
  });

  const openEditor = async (
    source: HandedOffSource,
    onNotOpened?: () => void
  ) => {
    handOffSource(source);

    let isOpening = false;

    try {
      const failure = await navigateTo(localePath('/editor'));
      isOpening = !isNavigationFailure(failure);
    } finally {
      if (!isOpening) {
        dropHandedOffSource(source);
        onNotOpened?.();
      }
    }
  };

  const capture = async (
    url: string,
    typed: string,
    colourScheme: ColourScheme
  ) => {
    dropUploadCheck();
    const running = new AbortController();
    runningCapture.value = running;

    let slowPageTimer: ReturnType<typeof setTimeout> | undefined;
    const stopSlowPageTimer = () => clearTimeout(slowPageTimer);
    running.signal.addEventListener('abort', stopSlowPageTimer);

    const startTry = (kind: Try) => {
      showPhase({ kind });
      slowPageTimer = setTimeout(
        () => showPhase({ kind: 'stillOpening' }),
        SLOW_PAGE_DELAY
      );
    };

    startTry('capturing');

    const answer = await requestCapture(
      { address: url, colourScheme },
      {
        signal: running.signal,
        onBusy: (wait) => {
          stopSlowPageTimer();
          showPhase({ kind: 'retrying', wait });
        },
        onSecondTry: () => startTry('secondTry')
      }
    );

    stopSlowPageTimer();

    if (answer.kind === 'dropped') return;

    if (answer.kind === 'captured') {
      finishedCapture = {
        kind: 'capture',
        address: tidyWebAddress(url, typed),
        colourScheme,
        screenshot: answer.screenshot
      };
      showPhase({ kind: 'openingEditor' });
      await openEditor(finishedCapture, () => {
        if (runningCapture.value !== running) return;

        runningCapture.value = undefined;
        if (status.value?.tone === 'info') status.value = undefined;
      });
    } else {
      showProblem(answer.kind);
      runningCapture.value = undefined;
    }
  };

  const openUpload = async (upload: Upload) => {
    const check = checkUpload(upload);
    uploadCheck = check;
    const checked = await check;

    if (uploadCheck !== check) return;

    dropUploadCheck();

    if (checked.kind !== 'upload') {
      showProblem(checked.kind);
      return;
    }

    dropPendingSource();
    await openEditor(checked);
  };

  return {
    status,
    isAddressRefused,
    isCapturing,
    refuse,
    capture,
    dropPendingCapture,
    dropPendingSource,
    openUpload
  };
};
