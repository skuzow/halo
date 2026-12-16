import type { WebAddress } from '#layers/capture/shared/domain/webAddress';

export type Source = WebAddress | { kind: 'upload'; file: File };
