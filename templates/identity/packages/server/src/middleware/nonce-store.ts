export class NonceStore {
  private readonly seen = new Map<string, number>()
  private cleanupTimer: ReturnType<typeof setInterval> | undefined

  constructor(cleanupIntervalMs = 60_000) {
    this.cleanupTimer = setInterval(() => this.cleanup(), cleanupIntervalMs)
    this.cleanupTimer.unref()
  }

  has(nonce: string): boolean {
    const expiresAt = this.seen.get(nonce)
    if (expiresAt === undefined) return false
    if (Date.now() >= expiresAt) {
      this.seen.delete(nonce)
      return false
    }
    return true
  }

  add(nonce: string, ttlMs: number): void {
    this.seen.set(nonce, Date.now() + ttlMs)
  }

  cleanup(): void {
    const now = Date.now()
    for (const [nonce, expiresAt] of this.seen) {
      if (now >= expiresAt) {
        this.seen.delete(nonce)
      }
    }
  }

  get size(): number {
    return this.seen.size
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = undefined
    }
    this.seen.clear()
  }
}
