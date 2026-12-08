import type { Source } from '#layers/mockup/shared/domain/source';

export type HandOffOutcome = 'editorNotReady';

export const handOffSource = (_source: Source): HandOffOutcome =>
  'editorNotReady';
