import { z } from 'zod'
import type { Caip2Network } from '@{{PROJECT_NAME}}/chain-config'

const FacilitatorConfigSchema = z.object({
  port: z.coerce.number().default(4022),
  privateKey: z.string().startsWith('0x'),
  rpcUrl: z.string().url().default('{{RPC_URL}}'),
  network: z.custom<Caip2Network>((value) => {
    return typeof value === 'string' && value.includes(':')
  }).default('{{NETWORK_CAIP2}}' as Caip2Network),

  verifyOnlyMode: z
    .string()
    .transform((v) => v === 'true')
    .default('true'),
  maxPerTransaction: z.coerce.number().default(1.0),
  maxDailyTotal: z.coerce.number().default(10.0),
  gasBufferPercent: z.coerce.number().default(50),

  facilitatorApiKey: z.string().optional(),
})

export type FacilitatorConfig = z.infer<typeof FacilitatorConfigSchema>

export function loadConfig(): FacilitatorConfig {
  return FacilitatorConfigSchema.parse({
    port: process.env.FACILITATOR_PORT,
    privateKey: process.env.FACILITATOR_PRIVATE_KEY,
    rpcUrl: process.env.RPC_URL,
    network: process.env.NETWORK,
    verifyOnlyMode: process.env.VERIFY_ONLY_MODE,
    maxPerTransaction: process.env.MAX_PER_TRANSACTION,
    maxDailyTotal: process.env.MAX_DAILY_TOTAL,
    gasBufferPercent: process.env.GAS_BUFFER_PERCENT,
    facilitatorApiKey: process.env.FACILITATOR_API_KEY,
  })
}
