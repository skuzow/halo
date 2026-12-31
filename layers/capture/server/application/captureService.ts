import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import type { BrowserRunCamera } from '#layers/capture/server/infrastructure/browserRunCamera';
import type { VisitorLimiter } from '#layers/capture/server/infrastructure/visitorLimiter';
import { readColourScheme } from '#layers/capture/shared/domain/colourScheme';
import { readWebAddress } from '#layers/capture/shared/domain/webAddress';

export type CaptureResult =
  { kind: 'captured'; png: Uint8Array } | { kind: CaptureFailure };

export class CaptureService {
  constructor(
    private readonly limiter: VisitorLimiter,
    private readonly camera: BrowserRunCamera
  ) {}

  async capture(
    asked: { address?: unknown; colourScheme?: unknown },
    visitor: string
  ): Promise<CaptureResult> {
    const { address } = asked;
    const reading = readWebAddress(typeof address === 'string' ? address : '');
    const colourScheme = readColourScheme(asked.colourScheme);

    if (reading.kind !== 'address' || !colourScheme) return { kind: 'invalid' };

    try {
      if (!(await this.limiter.allows(visitor))) return { kind: 'tooMany' };

      return await this.camera.shoot(reading.url, colourScheme);
    } catch {
      return { kind: 'unopened' };
    }
  }
}
