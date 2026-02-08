/**
 * Patch functions that modify base template files when identity overlay is active.
 * Each function receives the base file content and returns modified content.
 * Base templates contain marker comments (e.g. // {{IDENTITY_IMPORTS}}) that
 * patches replace with actual code.
 */

export function patchServerConfig(content: string): string {
  return content
    .replace(
      '// {{IDENTITY_CONFIG_FIELDS}}',
      `  // Auth gate
  identityRegistryAddress: z.string().startsWith('0x').optional(),
  rpcUrl: z.string().url().default('{{RPC_URL}}'),
  chainId: z.coerce.number().default({{CHAIN_ID}}),`,
    )
    .replace(
      '// {{IDENTITY_ENV_PARSE}}',
      `    identityRegistryAddress: process.env.IDENTITY_REGISTRY_ADDRESS,
    rpcUrl: process.env.RPC_URL,
    chainId: process.env.CHAIN_ID,`,
    )
    .replace(
      '// {{IDENTITY_VALIDATION}}',
      `  if (config.authMode === 'domain_gate' && !config.identityRegistryAddress) {
    throw new Error('IDENTITY_REGISTRY_ADDRESS is required when AUTH_MODE=domain_gate')
  }`,
    )
}

export function patchServerApp(content: string): string {
  return content
    .replace(
      '// {{IDENTITY_IMPORTS}}',
      `import { createPublicClient, http } from 'viem'
import { confluxESpace } from '@{{PROJECT_NAME}}/chain-config'
import { createAuthCheckMiddleware } from './middleware/auth-check.js'`,
    )
    .replace(
      '  // {{IDENTITY_MIDDLEWARE}}',
      `  // Setup auth gate middleware (before x402)
  if (config.authMode !== 'none') {
    const publicClient = createPublicClient({
      chain: confluxESpace,
      transport: http(config.rpcUrl),
    })

    app.use(createAuthCheckMiddleware({ config, publicClient }))
    logger.info(
      { authMode: config.authMode, registryAddress: config.identityRegistryAddress },
      'auth gate enabled',
    )
  } else {
    logger.info('auth gate disabled (AUTH_MODE=none)')
  }
`,
    )
}

export function patchClientConfig(content: string): string {
  return content
    .replace(
      '// {{IDENTITY_CONFIG_FIELDS}}',
      `  authEnabled: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  chainId: z.coerce.number().default({{CHAIN_ID}}),`,
    )
    .replace(
      '// {{IDENTITY_ENV_PARSE}}',
      `    authEnabled: process.env.AUTH_ENABLED,
    chainId: process.env.CHAIN_ID,`,
    )
}

export function patchClientPayAndFetch(content: string): string {
  return content
    .replace(
      '// {{IDENTITY_IMPORTS}}',
      `import { signRequest } from './sign-request.js'`,
    )
    .replace(
      '  // {{IDENTITY_FETCH_WRAP}}',
      `  // Wrap fetch to add auth headers when enabled
  const fetchWithPay = config.authEnabled
    ? async (url: string | URL | Request, init?: RequestInit) => {
        const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url
        const method = init?.method ?? 'GET'
        const body = init?.body ? String(init.body) : undefined

        const authHeaders = await signRequest(viemClient, {
          method,
          url: urlStr,
          body,
          chainId: config.chainId,
        })

        const mergedInit: RequestInit = {
          ...init,
          headers: {
            ...Object.fromEntries(new Headers(init?.headers).entries()),
            ...authHeaders,
          },
        }

        return baseFetchWithPay(url, mergedInit)
      }
    : baseFetchWithPay`,
    )
}

export function patchEnvExample(content: string): string {
  return content.replace(
    '# {{IDENTITY_ENV_VARS}}',
    `# ===== Client Auth =====
AUTH_ENABLED=false                  # true = sign requests (required when AUTH_MODE=domain_gate)

# ===== Identity Gating Contracts =====
ZK_VERIFIER_ADDRESS=0x...           # ZKVerifier contract address (from deployment)

# ===== Attestor Service =====
ATTESTOR_PRIVATE_KEY=0x...          # Attestor private key for signing attestations
ATTESTOR_URL=http://localhost:3003
PORT=3003
DEFAULT_EXPIRY_SECONDS=2592000
MOCK_MODE=false`,
  )
}

export function patchRootPackageJson(content: string): string {
  // Insert identity-related scripts into the root package.json
  return content.replace(
    '"// {{IDENTITY_SCRIPTS}}": ""',
    `"dev:attestor": "pnpm --filter @{{PROJECT_NAME}}/attestor dev",
    "test:contracts": "pnpm --filter @{{PROJECT_NAME}}/contracts test",
    "deploy:contracts": "pnpm --filter @{{PROJECT_NAME}}/contracts deploy"`,
  )
}

export function patchPnpmWorkspace(_content: string): string {
  // The base already has packages/* which covers identity packages
  return _content
}
