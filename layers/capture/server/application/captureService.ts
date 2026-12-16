import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import type { BrowserRunCamera } from '#layers/capture/server/infrastructure/browserRunCamera';
import type { VisitorLimiter } from '#layers/capture/server/infrastructure/visitorLimiter';
import { readWebAddress } from '#layers/capture/shared/domain/webAddress';

export type CaptureResult =
  { kind: 'captured'; png: Uint8Array } | { kind: CaptureFailure };

export class CaptureService {
  constructor(
    private readonly limiter: VisitorLimiter,
    private readonly camera: BrowserRunCamera
  ) {}

  async capture(typed: unknown, visitor: string): Promise<CaptureResult> {
    const reading = readWebAddress(typeof typed === 'string' ? typed : '');

    if (reading.kind !== 'address') return { kind: 'invalid' };

    try {
      if (!(await this.limiter.allows(visitor))) return { kind: 'tooMany' };

      const png = await this.camera.shoot(reading.url);

      return png ? { kind: 'captured', png } : { kind: 'unopened' };
    } catch {
      return { kind: 'unopened' };
    }
  }
}
