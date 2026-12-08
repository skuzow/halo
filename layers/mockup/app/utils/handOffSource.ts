import type { Source } from '#layers/mockup/shared/domain/source';

export type HandOffOutcome = 'editorNotReady' | 'editorOpened';

export type Upload = Extract<Source, { kind: 'upload' }>;

export type EditorRefusal = 'unreadable';

let handedOff: Upload | undefined;

let refusal: EditorRefusal | undefined;

export const handOffSource = (source: Source): HandOffOutcome => {
  if (source.kind === 'address') return 'editorNotReady';

  handedOff = source;

  return 'editorOpened';
};

export const hasHandedOffUpload = () => handedOff !== undefined;

export const dropHandedOffUpload = (upload: Upload) => {
  if (handedOff === upload) handedOff = undefined;
};

export const takeHandedOffUpload = () => {
  const upload = handedOff;
  handedOff = undefined;

  return upload;
};

export const refuseHandedOffUpload = (reason: EditorRefusal) => {
  refusal = reason;
};

export const withdrawEditorRefusal = () => {
  refusal = undefined;
};

export const takeEditorRefusal = () => {
  const reason = refusal;
  refusal = undefined;

  return reason;
};
