import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { generate } from '../dist/generator.js'

function makeAnswers(overrides = {}) {
  return {
    projectName: 'demo-app',
    preset: 'core',
    network: 'testnet',
    chainId: 71,
    rpcUrl: 'https://evmtestnet.confluxrpc.com',
    networkCaip2: 'eip155:71',
    authMode: 'none',
    authEnabled: 'false',
    packageManager: 'pnpm',
    ...overrides,
  }
}

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf-8')
}

test('generate core preset', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'create-x402-core-'))
  const oldCwd = process.cwd()

  try {
    process.chdir(tmpRoot)

    const answers = makeAnswers({ projectName: 'core-app', preset: 'core' })
    const targetDir = await generate(answers)

    assert.equal(path.basename(targetDir), 'core-app')
    assert.equal(fs.existsSync(targetDir), true)
    assert.ok(fs.existsSync(path.join(targetDir, 'examples/sandbox/src/index.ts')))
    assert.ok(fs.existsSync(path.join(targetDir, 'tools/client/src/index.ts')))
    assert.ok(fs.existsSync(path.join(targetDir, 'packages/express-middleware/src/index.ts')))

    assert.equal(fs.existsSync(path.join(targetDir, 'packages/contracts')), false)
    assert.equal(fs.existsSync(path.join(targetDir, 'packages/attestor')), false)
    assert.equal(fs.existsSync(path.join(targetDir, 'packages/identity-cli')), false)

    const env = readText(path.join(targetDir, '.env.example'))
    assert.match(env, /CHAIN_ID=71/)
    assert.match(env, /AUTH_MODE=none/)
    assert.match(env, /AUTH_ENABLED=false/)
    assert.equal(env.includes('{{'), false)
  } finally {
    process.chdir(oldCwd)
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  }
})

test('generate core+identity preset', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'create-x402-identity-'))
  const oldCwd = process.cwd()

  try {
    process.chdir(tmpRoot)

    const answers = makeAnswers({
      projectName: 'identity-app',
      preset: 'core+identity',
      authMode: 'domain_gate',
      authEnabled: 'true',
    })
    const targetDir = await generate(answers)

    assert.ok(fs.existsSync(path.join(targetDir, 'packages/contracts/hardhat.config.ts')))
    assert.ok(fs.existsSync(path.join(targetDir, 'packages/attestor/src/index.ts')))
    assert.ok(fs.existsSync(path.join(targetDir, 'packages/identity-cli/src/cli.ts')))

    const rootPkg = JSON.parse(readText(path.join(targetDir, 'package.json')))

    assert.equal(typeof rootPkg.scripts['dev:attestor'], 'string')
    assert.equal(typeof rootPkg.scripts['test:contracts'], 'string')
    assert.equal(typeof rootPkg.scripts['deploy:contracts'], 'string')

    const env = readText(path.join(targetDir, '.env.example'))
    assert.match(env, /AUTH_MODE=domain_gate/)
    assert.match(env, /AUTH_ENABLED=true/)
    assert.equal(env.includes('{{'), false)
  } finally {
    process.chdir(oldCwd)
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  }
})
