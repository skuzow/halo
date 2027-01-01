import { WorkerEntrypoint } from 'cloudflare:workers';

export default class LeavingVisitor extends WorkerEntrypoint<{
  HALO: Fetcher;
}> {
  async postAndLeaveAfter(
    stay: number,
    path: string,
    body: string,
    headers: Record<string, string>
  ) {
    try {
      const { status } = await this.env.HALO.fetch(`https://halo.test${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body,
        signal: AbortSignal.timeout(stay)
      });

      return `answered ${status}`;
    } catch {
      return 'left';
    }
  }
}
