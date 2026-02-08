import * as p from '@clack/prompts'
import pc from 'picocolors'

export interface WizardAnswers {
  projectName: string
  network: 'mainnet' | 'testnet'
  chainId: number
  rpcUrl: string
  authMode: 'none' | 'domain_gate'
  includeIdentity: boolean
  packageManager: 'pnpm' | 'npm' | 'yarn'
}

const VALID_DIR_RE = /^[a-zA-Z0-9_@][a-zA-Z0-9._@/-]*$/

export async function runWizard(): Promise<WizardAnswers | undefined> {
  const answers = await p.group(
    {
      projectName: () =>
        p.text({
          message: 'Project name',
          placeholder: 'my-x402-app',
          defaultValue: 'my-x402-app',
          validate(value) {
            if (!value) return 'Project name is required'
            if (!VALID_DIR_RE.test(value)) return 'Invalid directory name'
          },
        }),

      network: () =>
        p.select({
          message: 'Which network?',
          options: [
            {
              value: 'testnet' as const,
              label: `Conflux eSpace Testnet ${pc.dim('(chainId: 71)')}`,
              hint: 'recommended for development',
            },
            {
              value: 'mainnet' as const,
              label: `Conflux eSpace Mainnet ${pc.dim('(chainId: 1030)')}`,
            },
          ],
        }),

      authMode: () =>
        p.select({
          message: 'Authentication mode',
          options: [
            {
              value: 'none' as const,
              label: 'None',
              hint: 'pure x402 payments, no identity gate',
            },
            {
              value: 'domain_gate' as const,
              label: 'Domain gate',
              hint: 'wallet signature + on-chain identity registry',
            },
          ],
        }),

      includeIdentity: ({ results }) => {
        if (results.authMode !== 'domain_gate') {
          return Promise.resolve(false)
        }
        return p.confirm({
          message: 'Include identity contracts, attestor & CLI packages?',
          initialValue: true,
        })
      },

      packageManager: () =>
        p.select({
          message: 'Package manager',
          options: [
            { value: 'pnpm' as const, label: 'pnpm', hint: 'recommended' },
            { value: 'npm' as const, label: 'npm' },
            { value: 'yarn' as const, label: 'yarn' },
          ],
        }),
    },
    {
      onCancel() {
        return undefined
      },
    },
  )

  if (p.isCancel(answers)) return undefined

  const chainId = answers.network === 'mainnet' ? 1030 : 71
  const rpcUrl =
    answers.network === 'mainnet'
      ? 'https://evm.confluxrpc.com'
      : 'https://evmtestnet.confluxrpc.com'

  return {
    projectName: answers.projectName,
    network: answers.network,
    chainId,
    rpcUrl,
    authMode: answers.authMode,
    includeIdentity: answers.includeIdentity as boolean,
    packageManager: answers.packageManager,
  }
}
