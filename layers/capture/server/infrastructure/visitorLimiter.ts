export class VisitorLimiter {
  constructor(private readonly rateLimit: RateLimit) {}

  async allows(visitor: string) {
    const { success } = await this.rateLimit.limit({ key: visitor });

    return success;
  }
}
