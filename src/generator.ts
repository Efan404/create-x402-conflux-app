import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spinner } from '@clack/prompts'
import type { WizardAnswers } from './wizard.js'
import { copyDir, substituteInDir } from './utils.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function getTemplatesDir(): string {
  const dir = path.resolve(__dirname, '..', 'templates')
  if (!fs.existsSync(dir)) {
    throw new Error(`Templates directory not found at ${dir}`)
  }
  return dir
}

function syncRootScripts(targetDir: string, answers: WizardAnswers): void {
  const packageJsonPath = path.join(targetDir, 'package.json')
  if (!fs.existsSync(packageJsonPath)) return

  const pkgRaw = fs.readFileSync(packageJsonPath, 'utf-8')
  const pkg = JSON.parse(pkgRaw) as {
    scripts?: Record<string, string>
  }

  const scripts: Record<string, string> = {
    ...(pkg.scripts ?? {}),
  }

  if (answers.preset === 'core+identity') {
    scripts['dev:attestor'] = `pnpm --filter @${answers.projectName}/attestor dev`
    scripts['test:contracts'] = `pnpm --filter @${answers.projectName}/contracts test`
    scripts['deploy:contracts'] = `pnpm --filter @${answers.projectName}/contracts deploy`
  } else {
    delete scripts['dev:attestor']
    delete scripts['test:contracts']
    delete scripts['deploy:contracts']
  }

  pkg.scripts = scripts
  fs.writeFileSync(packageJsonPath, `${JSON.stringify(pkg, null, 2)}\n`)
}

export async function generate(answers: WizardAnswers): Promise<string> {
  const s = spinner()
  s.start('Generating project...')

  const targetDir = path.resolve(process.cwd(), answers.projectName)

  if (fs.existsSync(targetDir)) {
    const entries = fs.readdirSync(targetDir)
    if (entries.length > 0) {
      throw new Error(`Directory ${answers.projectName} already exists and is not empty`)
    }
  }

  const templatesDir = getTemplatesDir()
  const coreBaseDir = path.join(templatesDir, 'core-base')
  const identityDir = path.join(templatesDir, 'identity')

  copyDir(coreBaseDir, targetDir)

  if (answers.preset === 'core+identity') {
    copyDir(identityDir, targetDir)
  }

  const vars: Record<string, string> = {
    PROJECT_NAME: answers.projectName,
    CHAIN_ID: String(answers.chainId),
    RPC_URL: answers.rpcUrl,
    NETWORK_CAIP2: answers.networkCaip2,
    AUTH_MODE: answers.authMode,
    AUTH_ENABLED: answers.authEnabled,
  }

  substituteInDir(targetDir, vars)
  syncRootScripts(targetDir, answers)

  s.stop('Project generated!')
  return targetDir
}
