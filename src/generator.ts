import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spinner } from '@clack/prompts'
import type { WizardAnswers } from './wizard.js'
import { copyDir, substituteInDir } from './utils.js'
import {
  patchServerConfig,
  patchServerApp,
  patchClientConfig,
  patchClientPayAndFetch,
  patchEnvExample,
  patchRootPackageJson,
  patchPnpmWorkspace,
} from './patches.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function getTemplatesDir(): string {
  // In development (src/), templates are at ../templates
  // In dist (dist/), templates are at ../templates
  const dir = path.resolve(__dirname, '..', 'templates')
  if (!fs.existsSync(dir)) {
    throw new Error(`Templates directory not found at ${dir}`)
  }
  return dir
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
  const baseDir = path.join(templatesDir, 'base')
  const identityDir = path.join(templatesDir, 'identity')

  // 1. Copy base templates
  copyDir(baseDir, targetDir)

  // 2. Copy identity overlay if needed
  if (answers.includeIdentity) {
    copyDir(identityDir, targetDir)
  }

  // 3. Apply patches when identity is included, otherwise strip markers
  if (answers.includeIdentity) {
    applyPatches(targetDir)
  } else {
    stripIdentityMarkers(targetDir)
  }

  // 4. Variable substitution
  const vars: Record<string, string> = {
    PROJECT_NAME: answers.projectName,
    CHAIN_ID: String(answers.chainId),
    RPC_URL: answers.rpcUrl,
    NETWORK_CAIP2: `eip155:${answers.chainId}`,
    AUTH_MODE: answers.authMode,
  }

  substituteInDir(targetDir, vars)

  s.stop('Project generated!')
  return targetDir
}

function stripIdentityMarkers(targetDir: string): void {
  const filesToClean = [
    'packages/server/src/config.ts',
    'packages/server/src/app.ts',
    'packages/client/src/config.ts',
    'packages/client/src/pay-and-fetch.ts',
    '.env.example',
    'package.json',
  ]

  for (const file of filesToClean) {
    const filePath = path.join(targetDir, file)
    if (fs.existsSync(filePath)) {
      let content = fs.readFileSync(filePath, 'utf-8')
      // Remove lines containing identity markers
      content = content
        .split('\n')
        .filter((line) => !line.includes('{{IDENTITY_'))
        .join('\n')
      // Fix trailing commas in JSON (e.g. after removing last property)
      if (file.endsWith('.json')) {
        content = content.replace(/,(\s*[}\]])/g, '$1')
      }
      fs.writeFileSync(filePath, content)
    }
  }
}

function applyPatches(targetDir: string): void {
  const patches: Array<{ file: string; patch: (content: string) => string }> = [
    {
      file: 'packages/server/src/config.ts',
      patch: patchServerConfig,
    },
    {
      file: 'packages/server/src/app.ts',
      patch: patchServerApp,
    },
    {
      file: 'packages/client/src/config.ts',
      patch: patchClientConfig,
    },
    {
      file: 'packages/client/src/pay-and-fetch.ts',
      patch: patchClientPayAndFetch,
    },
    {
      file: '.env.example',
      patch: patchEnvExample,
    },
    {
      file: 'package.json',
      patch: patchRootPackageJson,
    },
    {
      file: 'pnpm-workspace.yaml',
      patch: patchPnpmWorkspace,
    },
  ]

  for (const { file, patch } of patches) {
    const filePath = path.join(targetDir, file)
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8')
      const patched = patch(content)
      fs.writeFileSync(filePath, patched)
    }
  }
}
