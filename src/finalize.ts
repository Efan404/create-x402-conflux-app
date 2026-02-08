import { execSync } from 'node:child_process'
import path from 'node:path'
import { spinner, outro, note } from '@clack/prompts'
import pc from 'picocolors'
import type { WizardAnswers } from './wizard.js'

export async function finalize(
  targetDir: string,
  answers: WizardAnswers,
): Promise<void> {
  const s = spinner()
  const projectName = path.basename(targetDir)

  s.start('Initializing git repository...')
  try {
    execSync('git init', { cwd: targetDir, stdio: 'ignore' })
    s.stop('Git repository initialized')
  } catch {
    s.stop('Skipped git init')
  }

  const pm = answers.packageManager
  s.start(`Installing dependencies with ${pm}...`)
  try {
    const installCmd = pm === 'yarn' ? 'yarn install' : `${pm} install`
    execSync(installCmd, { cwd: targetDir, stdio: 'ignore', timeout: 120_000 })
    s.stop('Dependencies installed')
  } catch {
    s.stop(`Could not install dependencies — run ${pc.cyan(`${pm} install`)} manually`)
  }

  const runPrefix = pm === 'npm' ? 'npm run' : pm
  const steps = [
    `cd ${projectName}`,
    'cp .env.example .env     # Fill in your private keys',
    `${runPrefix} build               # Build all packages`,
    `${runPrefix} dev:facilitator     # Start facilitator (terminal 1)`,
    `${runPrefix} dev:sandbox         # Start sandbox API (terminal 2)`,
    `${runPrefix} start:client        # Run client (terminal 3)`,
  ]

  if (answers.preset === 'core+identity') {
    steps.push('')
    steps.push('Identity setup:')
    steps.push(`  ${runPrefix} dev:attestor      # Start attestor service`)
    steps.push(`  ${runPrefix} test:contracts    # Run contract tests`)
    steps.push(`  ${runPrefix} deploy:contracts  # Deploy identity contracts`)
  }

  note(steps.join('\n'), 'Next steps')
  outro(pc.green(`Project created at ./${projectName}`))
}
