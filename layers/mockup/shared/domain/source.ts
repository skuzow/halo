import type { WebAddress } from '#layers/capture/shared/domain/webAddress';

export type Upload = { kind: 'upload'; file: File };

export type Source = WebAddress | Upload;

export type NamedSource = { kind: 'upload' | 'capture'; name: string };
