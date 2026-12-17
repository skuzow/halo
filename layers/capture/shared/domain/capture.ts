export const CAPTURE_FAILURES = [
  'invalid',
  'tooMany',
  'busy',
  'unopened'
] as const;

export type CaptureFailure = (typeof CAPTURE_FAILURES)[number];
