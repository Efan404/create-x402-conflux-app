import { execSync } from 'node:child_process'
import path from 'node:path'
import { spinner, log, outro, note } from '@clack/prompts'
import pc from 'picocolors'
import type { WizardAnswers } from './wizard.js'

export async function finalize(
  targetDir: string,
  answers: WizardAnswers,
): Promise<void> {
  const s = spinner()
  const projectName = path.basename(targetDir)

  // 1. Git init
  s.start('Initializing git repository...')
  try {
    execSync('git init', { cwd: targetDir, stdio: 'ignore' })
    s.stop('Git repository initialized')
  } catch {
    s.stop('Skipped git init')
  }

  // 2. Install dependencies
  const pm = answers.packageManager
  s.start(`Installing dependencies with ${pm}...`)
  try {
    const installCmd =
      pm === 'yarn' ? 'yarn install' : `${pm} install`
    execSync(installCmd, { cwd: targetDir, stdio: 'ignore', timeout: 120_000 })
    s.stop('Dependencies installed')
  } catch {
    s.stop(`Could not install dependencies — run ${pc.cyan(`${pm} install`)} manually`)
  }

  // 3. Next steps
  const steps = [
    `cd ${projectName}`,
    'cp .env.example .env     # Fill in your private keys',
    `${pm === 'npm' ? 'npm run' : pm} build               # Build all packages`,
    `${pm === 'npm' ? 'npm run' : pm} dev:facilitator     # Start facilitator (terminal 1)`,
    `${pm === 'npm' ? 'npm run' : pm} dev:server          # Start server (terminal 2)`,
    `${pm === 'npm' ? 'npm run' : pm} start:client        # Run client (terminal 3)`,
  ]

  if (answers.includeIdentity) {
    steps.push('')
    steps.push('Identity setup:')
    steps.push(`  ${pm === 'npm' ? 'npm run' : pm} test:contracts      # Run contract tests`)
    steps.push(`  ${pm === 'npm' ? 'npm run' : pm} deploy:contracts    # Deploy to Conflux eSpace`)
  }

  note(steps.join('\n'), 'Next steps')
  outro(pc.green(`Project created at ./${projectName}`))
}
