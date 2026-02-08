import { randomBytes } from 'crypto'
import { promises as dns } from 'dns'
import type { Logger } from 'pino'
import type { VerificationMethod } from './types.js'

export interface Challenge {
  code: string
  address: string
  domain: string
  createdAt: number
  method: VerificationMethod
}

export class DomainVerifier {
  private challenges: Map<string, Challenge> = new Map()
  private readonly CHALLENGE_EXPIRY_MS = 5 * 60 * 1000
  private logger: Logger
  private mockMode: boolean

  constructor(logger: Logger, mockMode = false) {
    this.logger = logger
    this.mockMode = mockMode
    setInterval(() => this.cleanupExpiredChallenges(), 60 * 1000)
  }

  generateChallenge(address: string, domain: string, method: VerificationMethod = 'http'): string {
    const code = `x402-verify-${randomBytes(16).toString('hex')}`
    this.challenges.set(this.getChallengeKey(address, domain), {
      code, address, domain, createdAt: Date.now(), method,
    })
    this.logger.info({ address, domain, code, method }, 'Generated verification challenge')
    return code
  }

  async verifyDomain(address: string, domain: string): Promise<{ success: boolean; error?: string }> {
    if (this.mockMode) {
      this.logger.info({ address, domain }, 'Mock mode: skipping verification')
      return { success: true }
    }

    const key = this.getChallengeKey(address, domain)
    const challenge = this.challenges.get(key)
    if (!challenge) return { success: false, error: 'No challenge found for this address/domain combination' }
    if (Date.now() - challenge.createdAt > this.CHALLENGE_EXPIRY_MS) {
      this.challenges.delete(key)
      return { success: false, error: 'Challenge expired' }
    }

    if (challenge.method === 'dns') return this.verifyDNS(domain, challenge.code, address, key)
    return this.verifyHTTP(domain, challenge.code, address, key)
  }

  private async verifyHTTP(domain: string, expectedChallenge: string, address: string, challengeKey: string): Promise<{ success: boolean; error?: string }> {
    try {
      const url = `https://${domain}/verify?address=${address}`
      this.logger.info({ url }, 'Fetching HTTP verification endpoint')

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000)
      const response = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'x402-Attestor/1.0' } })
      clearTimeout(timeoutId)

      if (!response.ok) return { success: false, error: `HTTP ${response.status}: ${response.statusText}` }
      const body = await response.text()

      if (body.trim() === expectedChallenge) {
        this.challenges.delete(challengeKey)
        return { success: true }
      }
      return { success: false, error: 'Challenge code mismatch' }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error)
      return { success: false, error: msg || 'Verification failed' }
    }
  }

  private async verifyDNS(domain: string, expectedChallenge: string, _address: string, challengeKey: string): Promise<{ success: boolean; error?: string }> {
    try {
      const dnsName = `_x402-verify.${domain}`
      const records = await dns.resolveTxt(dnsName)
      const values = records.flat()

      if (values.includes(expectedChallenge)) {
        this.challenges.delete(challengeKey)
        return { success: true }
      }
      return { success: false, error: 'Challenge code not found in DNS TXT records' }
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string }
      if (err.code === 'ENODATA' || err.code === 'ENOTFOUND') {
        return { success: false, error: `DNS TXT record not found for _x402-verify.${domain}` }
      }
      return { success: false, error: err.message || 'DNS verification failed' }
    }
  }

  getChallenge(address: string, domain: string): Challenge | undefined {
    return this.challenges.get(this.getChallengeKey(address, domain))
  }

  private cleanupExpiredChallenges(): void {
    const now = Date.now()
    for (const [key, challenge] of this.challenges.entries()) {
      if (now - challenge.createdAt > this.CHALLENGE_EXPIRY_MS) {
        this.challenges.delete(key)
      }
    }
  }

  private getChallengeKey(address: string, domain: string): string {
    return `${address.toLowerCase()}:${domain.toLowerCase()}`
  }
}
