#!/usr/bin/env node

import { Command } from 'commander'
import { config } from 'dotenv'
import { resolve } from 'path'

config({ path: resolve(process.cwd(), '../../.env') })

const program = new Command()

program
  .name('x402-identity')
  .description('CLI tool for managing x402 client identities')
  .version('0.1.0')

program
  .command('check')
  .description('Check identity registration status')
  .requiredOption('-a, --address <address>', 'Address to check')
  .option('--rpc <url>', 'RPC URL', process.env.RPC_URL || '{{RPC_URL}}')
  .option('--registry <address>', 'Identity registry contract address', process.env.IDENTITY_REGISTRY_ADDRESS)
  .action(async (options) => {
    const { createPublicClient, http } = await import('viem')
    const { confluxESpace } = await import('@{{PROJECT_NAME}}/chain-config')

    const client = createPublicClient({
      chain: confluxESpace,
      transport: http(options.rpc),
    })

    const IDENTITY_REGISTRY_ABI = [
      {
        inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
        name: 'isValid',
        outputs: [{ internalType: 'bool', name: '', type: 'bool' }],
        stateMutability: 'view',
        type: 'function',
      },
      {
        inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
        name: 'getIdentity',
        outputs: [
          { internalType: 'bytes32', name: 'domainHash', type: 'bytes32' },
          { internalType: 'uint64', name: 'issuedAt', type: 'uint64' },
          { internalType: 'uint64', name: 'expiresAt', type: 'uint64' },
          { internalType: 'bool', name: 'valid', type: 'bool' },
        ],
        stateMutability: 'view',
        type: 'function',
      },
    ] as const

    try {
      const identity = await client.readContract({
        address: options.registry as `0x${string}`,
        abi: IDENTITY_REGISTRY_ABI,
        functionName: 'getIdentity',
        args: [options.address as `0x${string}`],
      })

      const [domainHash, issuedAt, expiresAt, valid] = identity
      console.log(`\nIdentity for ${options.address}:`)
      console.log(`  Domain hash: ${domainHash}`)
      console.log(`  Issued at:   ${new Date(Number(issuedAt) * 1000).toISOString()}`)
      console.log(`  Expires at:  ${new Date(Number(expiresAt) * 1000).toISOString()}`)
      console.log(`  Valid:       ${valid}`)
    } catch (error) {
      console.error('Failed to check identity:', error instanceof Error ? error.message : error)
      process.exit(1)
    }
  })

program.parse()
