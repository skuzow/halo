import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import type { BrowserRunCamera } from '#layers/capture/server/infrastructure/browserRunCamera';
import { readWebAddress } from '#layers/capture/shared/domain/webAddress';

export type CaptureResult =
  { kind: 'captured'; png: Uint8Array } | { kind: CaptureFailure };

export class CaptureService {
  constructor(private readonly camera: BrowserRunCamera) {}

  async capture(typed: unknown): Promise<CaptureResult> {
    const reading = readWebAddress(typeof typed === 'string' ? typed : '');

    if (reading.kind !== 'address') return { kind: 'invalid' };

    try {
      return await this.camera.shoot(reading.url);
    } catch {
      return { kind: 'unopened' };
    }
  }
}
