import type { Look } from '#layers/mockup/shared/domain/look';
import type {
  ExportFormat,
  ExportScale
} from '#layers/mockup/shared/domain/exportFile';
import type { NamedSource } from '#layers/mockup/shared/domain/source';
import type { Shot } from '#layers/mockup/app/utils/readShot';
import { DEFAULT_CANVAS } from '#layers/mockup/shared/domain/look';
import {
  DEFAULT_EXPORT_FORMAT,
  DEFAULT_EXPORT_SCALE,
  EXPORT_FORMATS,
  exportFileName,
  exportSize
} from '#layers/mockup/shared/domain/exportFile';
import {
  copyToClipboard,
  downloadBlob,
  drawExport
} from '#layers/mockup/app/utils/exportMockup';

export type ExportResult = 'tooBig' | 'cannotMakeWebp' | 'copied' | 'cantCopy';

const RESULT_SHOWN_FOR = 4000;

export type ExportSource = NamedSource & { look?: Look; shot?: Shot };

type ReadySource = Required<ExportSource>;

export const useMockupExport = (source: () => ExportSource) => {
  const format = ref<ExportFormat>(DEFAULT_EXPORT_FORMAT);
  const scale = ref<ExportScale>(DEFAULT_EXPORT_SCALE);
  const isExporting = ref(false);
  const result = ref<ExportResult>();
  let hideResult: ReturnType<typeof setTimeout> | undefined;
  let isClosed = false;

  const hide = () => {
    clearTimeout(hideResult);
    result.value = undefined;
  };

  const show = (shown: ExportResult) => {
    clearTimeout(hideResult);
    result.value = shown;
    hideResult = setTimeout(hide, RESULT_SHOWN_FOR);
  };

  watch(() => source().shot, hide);

  onScopeDispose(() => {
    isClosed = true;
    clearTimeout(hideResult);
  });

  const isStale = (shot: Shot) => isClosed || source().shot !== shot;

  const size = computed(() =>
    exportSize(source().look?.canvas ?? DEFAULT_CANVAS, scale.value)
  );

  const exportOnce = async (run: (ready: ReadySource) => Promise<void>) => {
    const { kind, name, look, shot } = source();
    if (!look || !shot || isExporting.value) return;

    isExporting.value = true;
    try {
      await run({ kind, name, look, shot });
    } finally {
      isExporting.value = false;
    }
  };

  const download = () =>
    exportOnce(async ({ look, shot, ...named }) => {
      const fileSize = size.value;
      const fileFormat = format.value;
      const { type, otherTypeRefusal } = EXPORT_FORMATS[fileFormat];
      const blob = await drawExport({ look, shot, ...fileSize }, fileFormat);

      if (isStale(shot)) return;

      if (!blob) {
        show('tooBig');
        return;
      }

      if (blob.type !== type) {
        if (otherTypeRefusal) show(otherTypeRefusal);
        return;
      }

      hide();
      downloadBlob(blob, exportFileName(named, fileSize, fileFormat));
    });

  const copy = () =>
    exportOnce(async ({ look, shot }) => {
      const drawn = drawExport({ look, shot, ...size.value }, 'png');
      const png = drawn.then((blob) => {
        if (isStale(shot)) throw new Error('The Shot of this Export is gone');
        if (blob?.type !== EXPORT_FORMATS.png.type)
          throw new Error('The Mockup could not be encoded as a PNG');

        return blob;
      });
      const isCopied = await copyToClipboard(png);

      let outcome: ExportResult = 'copied';
      if (!isCopied) outcome = (await drawn) ? 'cantCopy' : 'tooBig';

      if (!isStale(shot)) show(outcome);
    });

  return { format, scale, size, result, isExporting, download, copy };
};
