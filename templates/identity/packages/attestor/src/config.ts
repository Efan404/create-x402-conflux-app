import { z } from 'zod'

export const AttestorConfigSchema = z.object({
  port: z.coerce.number().default(3003),
  attestorPrivateKey: z.string().startsWith('0x'),
  defaultExpirySeconds: z.coerce.number().default(2592000),
  mockMode: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
})

export type AttestorConfig = z.infer<typeof AttestorConfigSchema>

export function loadAttestorConfig(): AttestorConfig {
  return AttestorConfigSchema.parse({
    port: process.env.PORT,
    attestorPrivateKey: process.env.ATTESTOR_PRIVATE_KEY,
    defaultExpirySeconds: process.env.DEFAULT_EXPIRY_SECONDS,
    mockMode: process.env.MOCK_MODE,
  })
}
