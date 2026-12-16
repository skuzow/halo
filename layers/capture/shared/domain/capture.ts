export const CAPTURE_FAILURES = ['invalid', 'unopened'] as const;

export type CaptureFailure = (typeof CAPTURE_FAILURES)[number];
