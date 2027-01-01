import type { ColourScheme } from '#layers/capture/shared/domain/colourScheme';
import type { Upload } from '#layers/mockup/shared/domain/source';

export type FinishedCapture = {
  kind: 'capture';
  address: string;
  colourScheme: ColourScheme;
  screenshot: Blob;
};

export type HandedOffSource = Upload | FinishedCapture;

export type EditorRefusal = 'unreadable';

let handedOff: HandedOffSource | undefined;

let refusal: EditorRefusal | undefined;

export const handOffSource = (source: HandedOffSource) => {
  handedOff = source;
};

export const hasHandedOffSource = () => handedOff !== undefined;

export const dropHandedOffSource = (source: HandedOffSource) => {
  if (handedOff === source) handedOff = undefined;
};

export const takeHandedOffSource = () => {
  const source = handedOff;
  handedOff = undefined;

  return source;
};

export const refuseHandedOffSource = (reason: EditorRefusal) => {
  refusal = reason;
};

export const takeEditorRefusal = () => {
  const reason = refusal;
  refusal = undefined;

  return reason;
};
