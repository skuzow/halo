export type HandOffOutcome = 'editorNotReady';

export const handOffSource = (_href: string): HandOffOutcome =>
  'editorNotReady';
