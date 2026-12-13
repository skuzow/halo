import type { Look } from '#layers/mockup/shared/domain/look';
import type { ExportScale } from '#layers/mockup/shared/domain/exportFile';
import type { Shot } from '#layers/mockup/app/utils/readShot';
import {
  DEFAULT_EXPORT_SCALE,
  exportFileName,
  exportSize
} from '#layers/mockup/shared/domain/exportFile';
import {
  copyFile,
  drawExport,
  saveFile
} from '#layers/mockup/app/utils/exportMockup';

export type ExportResult = 'tooBig' | 'copied' | 'cantCopy';

const RESULT_SHOWN_FOR = 4000;

export type ExportSource = { name: string; look?: Look; shot?: Shot };

export const useMockupExport = (source: () => ExportSource) => {
  const scale = ref<ExportScale>(DEFAULT_EXPORT_SCALE);
  const isExporting = ref(false);
  const result = ref<ExportResult>();
  let hideResult: ReturnType<typeof setTimeout> | undefined;
  let isClosed = false;

  const show = (shown: ExportResult) => {
    clearTimeout(hideResult);
    result.value = shown;
    hideResult = setTimeout(() => {
      result.value = undefined;
    }, RESULT_SHOWN_FOR);
  };

  onScopeDispose(() => {
    isClosed = true;
    clearTimeout(hideResult);
  });

  const isStale = (shot: Shot) => isClosed || source().shot !== shot;

  const size = computed(() =>
    exportSize(source().look?.canvas ?? 'og', scale.value)
  );

  const download = async () => {
    const { name, look, shot } = source();
    if (!look || !shot || isExporting.value) return;

    const fileSize = size.value;
    isExporting.value = true;
    const blob = await drawExport({ look, shot, ...fileSize });
    isExporting.value = false;

    if (isStale(shot)) return;

    if (!blob) {
      show('tooBig');
      return;
    }

    saveFile(blob, exportFileName(name, fileSize));
  };

  const copy = async () => {
    const { look, shot } = source();
    if (!look || !shot || isExporting.value) return;

    isExporting.value = true;
    let failure: ExportResult = 'cantCopy';
    const png = drawExport({ look, shot, ...size.value }).then((blob) => {
      if (isStale(shot)) throw new Error('The Shot of this Export is gone');
      if (blob) return blob;
      failure = 'tooBig';
      throw new Error('The Mockup could not be encoded');
    });
    const isCopied = await copyFile(png);
    isExporting.value = false;

    if (isStale(shot)) return;

    show(isCopied ? 'copied' : failure);
  };

  return { scale, size, result, isExporting, download, copy };
};
