#!/usr/bin/env node

import { intro, outro, log } from '@clack/prompts'
import pc from 'picocolors'
import { runWizard } from './wizard.js'
import { generate } from './generator.js'
import { finalize } from './finalize.js'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const pkg = require('../package.json') as { version: string }

const args = process.argv.slice(2)

if (args.includes('--version') || args.includes('-v')) {
  console.log(pkg.version)
  process.exit(0)
}

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
  ${pc.bold('create-x402-app')} v${pkg.version}

  Scaffold a Conflux x402 payment project.
  Presets: core, core+identity

  ${pc.dim('Usage:')}
    npx create-x402-app
    npx create-x402-app --version
    npx create-x402-app --help
`)
  process.exit(0)
}

async function main() {
  intro(pc.bgCyan(pc.black(' create-x402-app ')))

  const answers = await runWizard()
  if (!answers) {
    outro(pc.dim('Setup cancelled.'))
    process.exit(0)
  }

  const targetDir = await generate(answers)
  await finalize(targetDir, answers)
}

main().catch((err) => {
  log.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
