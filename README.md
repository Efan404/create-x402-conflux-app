# create-x402-app

CLI scaffold for Conflux x402 projects.

## Usage

```bash
npx create-x402-app
```

The wizard asks for:

- project name
- preset (`core` or `core+identity`)
- network (mainnet/testnet)
- package manager

## Generated Structure

`v0.2.0+` generates a monorepo aligned with `Conflux-x402` core layout:

- `packages/chain-config`
- `packages/facilitator`
- `packages/express-middleware`
- `examples/sandbox`
- `tools/client`

With `core+identity`, it also adds:

- `packages/attestor`
- `packages/contracts`
- `packages/identity-cli`

## Breaking Change (v0.2.0)

`packages/server` is replaced by `examples/sandbox` as the paid API service entrypoint.
`dev:server` remains as an alias to `dev:sandbox` for compatibility.

## Development

```bash
pnpm install
pnpm build
pnpm test
```
