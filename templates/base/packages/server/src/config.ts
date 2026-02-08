import { z } from 'zod'

const AuthModeSchema = z.enum(['none', 'domain_gate']).default('none')

const ServerConfigSchema = z.object({
  port: z.coerce.number().default(4021),
  facilitatorUrl: z.string().url(),
  evmAddress: z.string().startsWith('0x'),
  paymentEnabled: z
    .string()
    .transform((v) => v === 'true')
    .default('true'),

  authMode: AuthModeSchema,
  // {{IDENTITY_CONFIG_FIELDS}}

  facilitatorApiKey: z.string().optional(),
})

export type AuthMode = z.infer<typeof AuthModeSchema>
export type ServerConfig = z.infer<typeof ServerConfigSchema>

export function loadServerConfig(): ServerConfig {
  const config = ServerConfigSchema.parse({
    port: process.env.SERVER_PORT,
    facilitatorUrl: process.env.FACILITATOR_URL,
    evmAddress: process.env.EVM_ADDRESS,
    paymentEnabled: process.env.PAYMENT_ENABLED,
    authMode: process.env.AUTH_MODE,
    // {{IDENTITY_ENV_PARSE}}
    facilitatorApiKey: process.env.FACILITATOR_API_KEY,
  })

  // {{IDENTITY_VALIDATION}}

  return config
}
