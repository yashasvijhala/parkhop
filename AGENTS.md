# AGENTS.md

Parkhop is a monorepo with a mobile-first website and the code it shares. Bun workspaces tie them together.

| Path            | Package         | What it is                                                  |
| --------------- | --------------- | ----------------------------------------------------------- |
| `apps/web`      | `@parkhop/web`  | The Next.js website, its backend, and the admin panel       |
| `packages/core` | `@parkhop/core` | Pricing, fees, opening hours, distances, labels, and limits |

`apps/web/AGENTS.md` holds the app's rules and the writing guidelines. Read it before you change anything.

## Shared code

- `packages/core` holds pure TypeScript: no database, no secrets, no React, no browser APIs. A future native app can import it unchanged.
- Import it by file: `@parkhop/core/parking`, `@parkhop/core/constants`. The package ships TypeScript source, and Next compiles it through `transpilePackages`.
- Limits, labels, and money rules belong in `packages/core/src/constants.ts` or `packages/core/src/parking.ts`, so the server, the UI, and the tests read the same values.

## Commands

Run these from the repository root:

```bash
bun install           # Install every workspace into one root node_modules
bun run dev           # Website at http://localhost:3000
bun run type-check    # Every workspace
bun run lint          # Every workspace
bun run test          # Website tests
bun run admin:grant you@example.com  # Make an account a superadmin
```

## Dependencies

- `bunfig.toml` keeps installs hoisted into the root `node_modules`.
- The project uses Bun 1.3.14, pinned in `packageManager`. A newer Bun writes a `bun.lock` format that Bun 1.3 and Vercel cannot read, so install with 1.3.14.
