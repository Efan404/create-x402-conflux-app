export type Caip2Network = `${string}:${string}`

export interface TokenConfig {
  readonly address: `0x${string}`
  readonly decimals: number
  readonly eip712: {
    readonly name: string
    readonly version: string
  }
}

export interface ChainConfig {
  readonly caip2Id: Caip2Network
  readonly chainId: number
  readonly rpcUrl: string
  readonly token: TokenConfig
}
