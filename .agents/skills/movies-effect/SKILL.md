---
name: movies-effect
description: Use when adding or changing Movies oRPC procedures, Effect v4 services, dependency layers, upstream adapters, or Hono runtime tests.
---

# Effect in Movies

Read the installed `node_modules/effect/AGENTS.md` before writing Effect code. Use the installed package's examples and source for version-specific APIs. For the client and host architecture, see [Shared product API](../../../docs/shared-api.md).

## Change a procedure

1. Reuse the domain's shared Zod input and output contracts in [router.ts](../../../packages/api/src/router.ts). Follow the domain tag to its service contract from [effect-services.ts](../../../packages/api/src/effect-services.ts). Add the operation there, then call it with the service tag's `.use` inside `effectHandler`. Web and native use these same contracts.
2. Keep the implementation in the domain's `Layer.effect` in `packages/services/src`. Acquire dependencies through their service tags. Bind external adapters in [product-services.ts](../../../packages/services/src/product-services.ts) or at the [Hono entry point](../../../apps/server/src/index.ts). Reuse the process runtime and the database pool it shares with Better Auth.
3. Put expected domain failures in the Effect error channel. Use the [existing errors and Promise adapters](../../../packages/api/src/effect-errors.ts) and translate public failure codes at the router. For TMDB calls, reuse [the TMDB service](../../../packages/services/src/tmdb-reader.ts) so parsing and status handling stay consistent.
4. Choose the authenticated procedure for account data. Take the owner ID from the verified session. Use `mutationProcedure` for relevant writes and emit the existing domain event on success so both clients invalidate the same data. Forward cancellation for reads and let started mutations finish their write-through and invalidation.

## Preserve failure behavior

- Use `Effect.all` with explicit concurrency for independent reads. Use [fulfilledValues](../../../packages/api/src/settled.ts) when the contract calls for an ordered partial result, as with list-card hydration.
- Recover from optional upstream failures where the domain defines a fallback. For example, an IMDb rating outage keeps the title link, while a failed title lookup reaches the RPC error boundary. Keep caching around the upstream adapters so fallback values never become cached answers.
- Keep catalog-only startup working without a database URL. Public TMDB reads can still run, operations that need storage report its absence, and fuzzy search or IMDb ratings can use their existing fallback.

## Exercise the same layers as production

For domain tests, provide fake upstreams to the real layer. Reuse [test-layers.ts](../../../packages/services/src/test-layers.ts) for TMDB, catalog or search fixtures. For example, this composes the same search implementation with a test TMDB fetcher and an empty index.

```ts
const layer = searchLayer.pipe(
  Layer.provide([
    Tmdb.layer(fetcher),
    Layer.succeed(FuzzySearch, () => Effect.succeed([])),
  ]),
);
const result = await Effect.runPromise(
  Search.use((search) => search.suggestions({ query: 'alien' })).pipe(Effect.provide(layer)),
);
```

When a change affects authentication, response validation, cancellation or mutation events, use the [Hono RPC test client](../../../apps/server/src/test-services.ts) to exercise the transport. When wiring new layers, verify through the [production graph test](../../../apps/server/src/product-services.test.ts). For changes to resource ownership, cover both [request draining](../../../apps/server/src/serve-api.test.ts) and [pool release](../../../packages/services/src/database.test.ts). Run the checks in [CONTRIBUTING.md](../../../CONTRIBUTING.md) before updating the PR.
