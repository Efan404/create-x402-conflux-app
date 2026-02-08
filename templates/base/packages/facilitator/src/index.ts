import dotenv from 'dotenv'
import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWalletClient, http, publicActions } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { x402Facilitator } from '@x402/core/facilitator'
import { toFacilitatorEvmSigner } from '@x402/evm'
import { registerExactEvmScheme } from '@x402/evm/exact/facilitator'
import type { PaymentPayload, PaymentRequirements, SettleResponse, VerifyResponse } from '@x402/core/types'
import { confluxESpace } from '@{{PROJECT_NAME}}/chain-config'
import { loadConfig } from './config.js'
import { logger } from './logger.js'

const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env')
dotenv.config({ path: envPath })

const config = loadConfig()

const account = privateKeyToAccount(config.privateKey as `0x${string}`)
logger.info({ address: account.address, network: config.network, verifyOnly: config.verifyOnlyMode }, 'facilitator wallet')

const viemClient = createWalletClient({
  account,
  chain: confluxESpace,
  transport: http(config.rpcUrl),
}).extend(publicActions)

const evmSigner = toFacilitatorEvmSigner({
  getCode: (args: { address: `0x${string}` }) => viemClient.getCode(args),
  address: account.address,
  readContract: (args: {
    address: `0x${string}`
    abi: readonly unknown[]
    functionName: string
    args?: readonly unknown[]
  }) =>
    viemClient.readContract({
      ...args,
      args: args.args ?? [],
    }),
  verifyTypedData: (args: {
    address: `0x${string}`
    domain: Record<string, unknown>
    types: Record<string, unknown>
    primaryType: string
    message: Record<string, unknown>
    signature: `0x${string}`
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }) => viemClient.verifyTypedData(args as any),
  writeContract: (args: {
    address: `0x${string}`
    abi: readonly unknown[]
    functionName: string
    args: readonly unknown[]
  }) =>
    viemClient.writeContract({
      ...args,
      args: args.args ?? [],
    }),
  sendTransaction: (args: { to: `0x${string}`; data: `0x${string}` }) =>
    viemClient.sendTransaction(args),
  waitForTransactionReceipt: (args: { hash: `0x${string}` }) =>
    viemClient.waitForTransactionReceipt(args),
})

const facilitator = new x402Facilitator()
  .onBeforeVerify(async (context) => {
    const payload = context.paymentPayload.payload as {
      authorization?: { from?: string }
    }
    const payer = payload?.authorization?.from
    logger.info({ payer }, 'verify request received')
  })
  .onAfterVerify(async (context) => {
    logger.info(
      { payer: context.result.payer, isValid: context.result.isValid },
      'verify completed',
    )
  })
  .onBeforeSettle(async (context) => {
    if (config.verifyOnlyMode) {
      logger.info('verify-only mode: settlement blocked')
      return { abort: true, reason: 'VERIFY_ONLY_MODE' }
    }
    logger.info('settlement starting')
  })
  .onAfterSettle(async (context) => {
    const tx = context.result.transaction
    const network = context.result.network
    logger.info({ tx, network }, 'settlement completed')
  })
  .onSettleFailure(async (context) => {
    logger.error({ error: context.error }, 'settlement failed')
  })

registerExactEvmScheme(facilitator, {
  signer: evmSigner,
  networks: config.network,
})

const app = express()
app.use(express.json())

// API key middleware
if (config.facilitatorApiKey) {
  app.use((req, res, next) => {
    if (req.path === '/health') return next()
    const apiKey = req.headers['x-api-key']
    if (apiKey !== config.facilitatorApiKey) {
      logger.warn({ path: req.path }, 'API key validation failed')
      return res.status(401).json({ error: 'Unauthorized' })
    }
    next()
  })
  logger.info('API key protection enabled')
}

app.post('/verify', async (req, res) => {
  try {
    const { paymentPayload, paymentRequirements } = req.body as {
      paymentPayload: PaymentPayload
      paymentRequirements: PaymentRequirements
    }

    if (!paymentPayload || !paymentRequirements) {
      res.status(400).json({ error: 'Missing paymentPayload or paymentRequirements' })
      return
    }

    const response: VerifyResponse = await facilitator.verify(paymentPayload, paymentRequirements)
    res.json(response)
  } catch (error) {
    logger.error({ error }, 'verify endpoint error')
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' })
  }
})

app.post('/settle', async (req, res) => {
  try {
    const { paymentPayload, paymentRequirements } = req.body as {
      paymentPayload: PaymentPayload
      paymentRequirements: PaymentRequirements
    }

    if (!paymentPayload || !paymentRequirements) {
      res.status(400).json({ error: 'Missing paymentPayload or paymentRequirements' })
      return
    }

    const response: SettleResponse = await facilitator.settle(paymentPayload, paymentRequirements)
    res.json(response)
  } catch (error) {
    logger.error({ error }, 'settle endpoint error')

    const msg = error instanceof Error ? error.message : String(error)
    if (msg.includes('VERIFY_ONLY_MODE') || msg.includes('Settlement aborted:')) {
      const reason = msg.includes('Settlement aborted:')
        ? msg.replace('Settlement aborted: ', '')
        : 'VERIFY_ONLY_MODE'
      res.json({
        success: false,
        errorReason: reason,
        transaction: '',
        network: config.network,
      } as SettleResponse)
      return
    }

    res.status(500).json({ error: msg })
  }
})

app.get('/supported', (_req, res) => {
  try {
    const response = facilitator.getSupported()
    res.json(response)
  } catch (error) {
    logger.error({ error }, 'supported endpoint error')
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' })
  }
})

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    verifyOnlyMode: config.verifyOnlyMode,
    network: config.network,
  })
})

app.listen(config.port, () => {
  logger.info(
    {
      port: config.port,
      network: config.network,
      verifyOnly: config.verifyOnlyMode,
      hasApiKey: !!config.facilitatorApiKey,
    },
    'facilitator started',
  )
})
