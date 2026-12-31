import { isNavigationFailure } from 'vue-router';
import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import type { ColourScheme } from '#layers/capture/shared/domain/colourScheme';
import type { WebAddressReading } from '#layers/capture/shared/domain/webAddress';
import type { ScreenshotReading } from '#layers/mockup/shared/domain/screenshot';
import type { Source, Upload } from '#layers/mockup/shared/domain/source';
import type {
  EditorRefusal,
  FinishedCapture,
  HandedOffSource
} from '#layers/mockup/app/utils/handOffSource';
import { requestCapture } from '#layers/capture/app/utils/requestCapture';
import { tidyWebAddress } from '#layers/capture/shared/domain/webAddress';
import { checkPixels } from '#layers/mockup/shared/domain/screenshot';
import {
  dropHandedOffSource,
  handOffSource,
  hasHandedOffSource,
  takeEditorRefusal
} from '#layers/mockup/app/utils/handOffSource';

export type Refusal = Exclude<WebAddressReading | ScreenshotReading, Source>;

type Problem = Refusal['kind'] | CaptureFailure | EditorRefusal;

type Status =
  | { tone: 'error'; key: `create.${Problem}` }
  | { tone: 'info'; key: 'create.capturing' | 'create.retrying' };

export const useCreateCapture = () => {
  const localePath = useLocalePath();
  const router = useRouter();

  const runningCapture = shallowRef<AbortController>();
  const isCapturing = computed(() => runningCapture.value !== undefined);
  const status = ref<Status>();
  let finishedCapture: FinishedCapture | undefined;

  let pixelCheck: Promise<ScreenshotReading> | undefined;

  const showProblem = (kind: Problem) => {
    status.value = { tone: 'error', key: `create.${kind}` };
  };

  const dropPixelCheck = () => {
    pixelCheck = undefined;
  };

  const refuse = (kind: Refusal['kind']) => {
    dropPixelCheck();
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
    dropPixelCheck();
    dropPendingCapture();
  };

  const isEditor = (path: string) => path === localePath('/editor');

  const waitForPixelCheck = async () => {
    while (pixelCheck) await pixelCheck;
  };

  const stopGuardingEditor = router.beforeResolve(async (to) => {
    if (!isEditor(to.path)) return true;

    await waitForPixelCheck();

    return hasHandedOffSource();
  });

  onBeforeRouteLeave((to) => {
    if (!isEditor(to.path)) dropPendingSource();
  });

  onBeforeUnmount(() => {
    stopGuardingEditor();
    dropPixelCheck();
    runningCapture.value?.abort();
  });

  const openEditor = async (source: HandedOffSource) => {
    handOffSource(source);
    status.value = undefined;

    const failure = await navigateTo(localePath('/editor'));
    if (isNavigationFailure(failure)) dropHandedOffSource(source);
  };

  const capture = async (
    url: string,
    typed: string,
    colourScheme: ColourScheme
  ) => {
    dropPixelCheck();
    const running = new AbortController();
    runningCapture.value = running;
    status.value = { tone: 'info', key: 'create.capturing' };

    const answer = await requestCapture(
      { address: url, colourScheme },
      {
        signal: running.signal,
        onRetry: () => {
          status.value = { tone: 'info', key: 'create.retrying' };
        }
      }
    );

    if (answer.kind === 'dropped') return;

    if (answer.kind === 'captured') {
      finishedCapture = {
        kind: 'capture',
        address: tidyWebAddress(url, typed),
        colourScheme,
        screenshot: answer.screenshot
      };
      await openEditor(finishedCapture);
    } else {
      showProblem(answer.kind);
    }

    if (runningCapture.value === running) runningCapture.value = undefined;
  };

  const openUpload = async (upload: Upload) => {
    const check = checkPixels(upload);
    pixelCheck = check;
    const checked = await check;

    if (pixelCheck !== check) return;

    dropPixelCheck();

    if (checked.kind !== 'upload') {
      showProblem(checked.kind);
      return;
    }

    dropPendingSource();
    await openEditor(checked);
  };

  return {
    status,
    isCapturing,
    refuse,
    capture,
    dropPendingCapture,
    dropPendingSource,
    openUpload
  };
};
