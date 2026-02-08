import * as p from '@clack/prompts'
import pc from 'picocolors'

export type ScaffoldPreset = 'core' | 'core+identity'

export interface WizardAnswers {
  projectName: string
  preset: ScaffoldPreset
  network: 'mainnet' | 'testnet'
  chainId: number
  rpcUrl: string
  networkCaip2: `eip155:${number}`
  authMode: 'none' | 'domain_gate'
  authEnabled: 'true' | 'false'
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

      preset: () =>
        p.select({
          message: 'Template preset',
          options: [
            {
              value: 'core' as const,
              label: 'Core',
              hint: 'facilitator + sandbox + client + express middleware',
            },
            {
              value: 'core+identity' as const,
              label: 'Core + Identity',
              hint: 'core plus contracts + attestor + identity CLI',
            },
          ],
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

  const networkCaip2 = `eip155:${chainId}` as const
  const identityPreset = answers.preset === 'core+identity'

  return {
    projectName: answers.projectName,
    preset: answers.preset,
    network: answers.network,
    chainId,
    rpcUrl,
    networkCaip2,
    authMode: identityPreset ? 'domain_gate' : 'none',
    authEnabled: identityPreset ? 'true' : 'false',
    packageManager: answers.packageManager,
  }
}
