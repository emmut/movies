# Dependency upgrade — 2026-12-16

Reviewed nine workspace/root manifests, the shared catalog, aliases, overrides, both local patches, development tooling, the lockfile and the package-manager pin against the npm registry (94 external package identities). Started from the refreshed `main` at `24e233ac`. No open aggregate upgrade PR existed; single-package Dependabot and feature PRs were left untouched. Node remains pinned at 24.11.1. React/React DOM 19.3.1, TypeScript 7.0.2, Tailwind/PostCSS integration 4.3.5, Drizzle and other unchanged current packages were retained.

Registry selection used a release-age cutoff of 2026-12-15 07:25 UTC (24 hours). No release-age exclusions, build approvals, dependency-skill approvals, integrity checks, or other supply-chain settings were added or relaxed. Versions below reflect installed resolutions, not just manifest ranges.

## Version changes

| Package | Before | After | Upstream notes |
| --- | --- | --- | --- |
| `@better-auth/expo` | 1.7.25 | 1.7.30 | [Releases](https://github.com/better-auth/better-auth/releases) |
| `@orpc/client` | 1.16.2 | 1.17.3 | [Releases](https://github.com/middleapi/orpc/releases) |
| `@orpc/server` | 1.16.2 | 1.17.3 | [Releases](https://github.com/middleapi/orpc/releases) |
| `@playwright/test` | 1.65.1 | 1.66.0 | [Releases](https://github.com/microsoft/playwright/releases) |
| `varlock` | 1.25.0 | 1.26.0 | [Releases](https://github.com/dmno-dev/varlock/releases) |
| `@better-auth/passkey` | 1.7.25 | 1.7.30 | [Releases](https://github.com/better-auth/better-auth/releases) |
| `@primer/octicons-react` | 19.42.0 | 19.43.1 | [Releases](https://github.com/primer/octicons/releases) |
| `@tanstack/react-query` | 5.107.1 | 5.108.7 | [Releases](https://github.com/TanStack/query/releases) |
| `@types/node` | 26.6.6 | 26.6.12 | [Type history](https://github.com/DefinitelyTyped/DefinitelyTyped/commits/master/types/node) |
| `@types/react` | 19.3.0 | 19.3.4 | [Type history](https://github.com/DefinitelyTyped/DefinitelyTyped/commits/master/types/react) |
| `better-auth` | 1.7.25 | 1.7.30 | [Releases](https://github.com/better-auth/better-auth/releases) |
| `lucide-react` | 1.73.0 | 1.92.0 | [Releases](https://github.com/lucide-icons/lucide/releases) |
| `next` | 16.4.6 | 16.5.1 | [Releases](https://github.com/vercel/next.js/releases) |
| `postcss` | 8.5.33 | 8.5.35 | [Releases](https://github.com/postcss/postcss/releases) |
| `posthog-js` | 1.449.2 | 1.460.0 | [Releases](https://github.com/PostHog/posthog-js/releases) |
| `posthog-node` | 5.73.1 | 6.9.2 | [Releases](https://github.com/PostHog/posthog-js/releases) |
| `vitest` | 5.1.0 | 5.1.2 | [Releases](https://github.com/vitest-dev/vitest/releases) |
| `vite-plus` | 1.6.0 | 1.10.0 | [Releases](https://github.com/voidzero-dev/vite-plus/releases) |
| `@vitest/coverage-v8` | 5.1.0 | 5.1.2 | [Releases](https://github.com/vitest-dev/vitest/releases) |
| `@tanstack/react-query-devtools` | 5.107.1 | 5.108.7 | [Releases](https://github.com/TanStack/query/releases) |
| `eslint-plugin-better-tailwindcss` | 4.11.0 | 4.12.0 | [Releases](https://github.com/schoero/eslint-plugin-better-tailwindcss/releases) |
| `fallow` | 3.43.0 | 3.58.0 | [Releases](https://github.com/fallow-rs/fallow/releases) |
| `railway` | 3.17.0 | 3.23.1 | [Releases](https://github.com/railwayapp/railway-ts-sdk/releases) |
| `shadcn` | 4.23.0 | 4.24.1 | [Releases](https://github.com/shadcn-ui/ui/releases) |
| `turbo` | 2.11.11 | 2.11.14 | [Releases](https://github.com/vercel/turborepo/releases) |
| `@babel/runtime` | 7.29.14 | 7.29.19 | [Releases](https://github.com/babel/babel/releases) |
| `expo` | 58.0.25 | 58.1.3 | [Releases](https://github.com/expo/expo/releases) |
| `expo-glass-effect` | 58.0.5 | 58.0.6 | [Releases](https://github.com/expo/expo/releases) |
| `expo-image` | 58.0.18 | 58.0.19 | [Releases](https://github.com/expo/expo/releases) |
| `expo-network` | 58.0.5 | 58.0.6 | [Releases](https://github.com/expo/expo/releases) |
| `expo-router` | 58.0.31 | 58.1.0 | [Releases](https://github.com/expo/expo/releases) |
| `expo-secure-store` | 58.0.3 | 58.0.4 | [Releases](https://github.com/expo/expo/releases) |
| `expo-status-bar` | 58.0.5 | 58.0.6 | [Releases](https://github.com/expo/expo/releases) |
| `expo-web-browser` | 58.0.8 | 58.1.0 | [Releases](https://github.com/expo/expo/releases) |
| `heroui-native` | 1.0.11 | 1.1.2 | [Releases](https://github.com/heroui-inc/heroui-native/releases) |
| `lucide-react-native` | 1.73.0 | 1.92.0 | [Releases](https://github.com/lucide-icons/lucide/releases) |
| `react-native` | 0.88.1 | 0.88.2 | [Releases](https://github.com/react/react-native/releases) |
| `react-native-screens` | 4.30.1 | 4.31.0 | [Releases](https://github.com/software-mansion/react-native-screens/releases) |
| `uniwind` | 1.13.2 | 1.14.1 | [Releases](https://github.com/uni-stack/uniwind/releases) |
| `@babel/plugin-transform-destructuring` | 7.29.13 | 7.29.17 | [Releases](https://github.com/babel/babel/releases) |
| `@babel/plugin-transform-parameters` | 7.29.7 | 7.29.17 | [Releases](https://github.com/babel/babel/releases) |
| `@react-native/metro-config` | 0.88.1 | 0.88.2 | [Releases](https://github.com/react/react-native/releases) |
| `babel-preset-expo` | 58.0.25 | 58.0.30 | [Releases](https://github.com/expo/expo/releases) |
| `@hono/node-server` | 2.1.8 | 2.1.12 | [Releases](https://github.com/honojs/node-server/releases) |
| `hono` | 4.13.18 | 5.0.3 | [Releases](https://github.com/honojs/hono/releases) |
| `tsx` | 4.23.15 | 4.23.16 | [Releases](https://github.com/privatenumber/tsx/releases) |
| `@orpc/tanstack-query` | 1.16.2 | 1.17.3 | [Releases](https://github.com/middleapi/orpc/releases) |
| `pnpm` | 12.18.0 | 12.29.0 | [Releases](https://github.com/pnpm/pnpm/releases) |
| `@voidzero-dev/vite-plus-core` | 1.6.0 (Vite alias) | 8.4.2000 | [Releases](https://github.com/voidzero-dev/vite-plus/releases) |

The esbuild override already allows 0.28.2; the regenerated lock resolves it without changing the override. pnpm’s previously stale bootstrap pin (12.15.0) is now synchronized at 12.29.0 using pnpm and the registry-verified integrity.

## Release review and migrations

- **Hono 5 (major):** reviewed the [v5 migration guide](https://github.com/honojs/hono/blob/v5.0.3/docs/MIGRATION.md) and [Hono releases](https://github.com/honojs/hono/releases). ESM and Node 22.12+ are already satisfied. The Node adapter is independently updated to 2.1.12. This server uses raw Request/Headers for Better Auth and oRPC, not Hono signed-cookie helpers or affected JSON/query overloads. Checked route matching, CORS, error handling and server initialization; added a regression test asserting a non-Error auth-handler rejection becomes a generic 500 with CORS, without leaking the failure.
- **PostHog Node 6 (major):** reviewed the version-matched npm package's `MIGRATION.md` and [version-matched Node changelog](https://github.com/PostHog/posthog-js/blob/posthog-node%406.9.2/packages/node/CHANGELOG.md) spanning all intermediate releases. The major switches ingestion to the newer capture routes, uses project tokens rather than personal keys and changes exception/options, flush errors and feature flag callback APIs. The web server's `src/lib/posthog.ts` only constructs a client using its existing project key and host. No affected method or custom capture proxy exists in the repository; confirm that any externally configured proxy forwards the new endpoints and headers before deployment. [Browser changelog](https://github.com/PostHog/posthog-js/blob/posthog-js%401.460.0/packages/browser/CHANGELOG.md) updates include network error callbacks, lazy sanitization, masking and engagement/event handling; existing initialization and capture usage require no rewrite. The intermediate Node feature-flag evaluation and transactional-email API changes are not used.
- **Better Auth 1.7.26–1.7.30:** reviewed [the comparison](https://github.com/better-auth/better-auth/compare/v1.7.25...v1.7.30), OTP/JWT/OAuth, passkey and session/storage fixes. Keep Expo, server and passkey aligned. No required schema migration for the project's used APIs was identified. The upstream passkey client still loses WebAuthn causes, so ported the versioned patch to 1.7.30 including registration error branches; extended SDK-boundary regression coverage to include aborted registration and already-registered authenticators (eight passkey tests).
- **Railway 3.17–3.23:** [SDK releases](https://github.com/railwayapp/railway-ts-sdk/releases) add/adjust volume and backup APIs and generated types. The upstream service deploy still does not forward deploy options: refreshed the patch across shipped ESM/CJS entrypoints and declaration files, retaining the new volume behavior. Patch regression tests cover all entrypoints. CLI floor remains 5.42.1; no deployment was performed.
- **Next.js 16.4.7–16.5.1:** [release history](https://github.com/vercel/next.js/releases) covers Cache Components, streaming, route/loading and image optimization changes. Checked App Router configuration, cache and hydration call sites, the Varlock integration alias and image usage; existing partial-prefetch opt-out remains unchanged. The later 16.5.2 security release is temporarily age-ineligible (see below). The existing `useIsClient` implementation is used directly; no mounted-state wrapper was added.
- **oRPC 1.17.3:** [release history](https://github.com/middleapi/orpc/releases) changes validation error issue wire shapes (message/path), malformed decoding and error encoding. Audited shared request/client contracts and the tests for invalid input and error disclosure. No consumer relies on the removed validation metadata; all three oRPC packages remain aligned.
- **Vite+ 1.7–1.10:** [comparison](https://github.com/voidzero-dev/vite-plus/compare/v1.6.0...v1.10.0) changes the Vite-compatible version numbering of the core alias, runner/linter and cached task environment behavior. The exact core alias 8.4.2000 matches the Vite+ 1.10.0 package; Vitest and coverage are both 5.1.2 ([notes](https://github.com/vitest-dev/vitest/releases)). Current uncached vp scripts and config need no changes. New lint diagnostics identify two existing plain img elements in test mocks, not runtime images. No lint rules were disabled.
- **pnpm 12.19–12.29:** [comparison](https://github.com/pnpm/pnpm/compare/v12.18.0...v12.29.0) and bundled changelog cover release-age verification, tarball handling, script shell execution, peers, lockfile and skill provisioning safeguards. Preserve Vite+ provisioning and all approvals. The new pnpm warns that peerDependencyRules will be removed in pnpm 13; no policy migration now. Dependency-supplied skills remain unapproved.
- **Playwright 1.66:** [release notes](https://github.com/microsoft/playwright/releases/tag/v1.66.0) cover project web servers, retry rules/strategy, locator and browser changes. Reviewed the changed async locator predicate semantics, required attributes in ARIA snapshots, relative AI snapshot URLs and default cookie paths; the suites do not use those affected APIs. Current numeric retry, root web server configuration and locators remain compatible at collection; actual browser runs are limited below.
- **Native:** reviewed [Expo 58.1.3](https://github.com/expo/expo/releases/tag/expo%4058.1.3), [Expo Router 58.1.0](https://github.com/expo/expo/releases/tag/expo-router%4058.1.0), [Babel preset 58.0.30](https://github.com/expo/expo/releases/tag/babel-preset-expo%4058.0.30), and package-bundled changelogs: Glass Effect SwiftPM packaging, Image iOS size/AVIF fixes, Network Android blocked-network events, Secure Store keychain separation for Expo Go, Status Bar web resolution, Web Browser optional auth-session headers. Expo 58.1 also changes SwiftPM worklet headers and Metro module-resolution defaults to preserve CSS/tree-shaking support. Babel preset fixes server-function registration and DOM component cache paths; those features are not used in this native app. Router protected guards remove routes in the same render and unsafe navigation schemes are blocked; checked auth layouts and link usage. Matched RN/Metro 0.88.2 to Expo's shipped bundledNativeModules.json ([RN release](https://github.com/react/react-native/releases/tag/v0.88.2)). [HeroUI Native 1.1.2](https://github.com/heroui-inc/heroui-native/releases) has overlay/theme/ring changes and an optional bottom-sheet native peer; the app uses provider/popover/skeleton, not that bottom sheet. [Uniwind 1.14.1](https://github.com/uni-stack/uniwind/releases) changes Metro/cache/native styles; checked Metro and styling setup. [Screens 4.31.0](https://github.com/software-mansion/react-native-screens/releases) native navigation fixes. No new native API or build plugin needed. Physical-device navigation, authentication and overlays should still receive a smoke test.
- **Remaining tooling/UI:** checked [TanStack Query/devtools](https://github.com/TanStack/query/releases) observer/cache and type fixes, [PostCSS](https://github.com/postcss/postcss/releases) parsing fixes, [Lucide](https://github.com/lucide-icons/lucide/compare/1.73.0...1.92.0) icon changes, [Octicons](https://github.com/primer/octicons/releases), [Babel 7](https://github.com/babel/babel/releases) transpilation fixes, [tsx](https://github.com/privatenumber/tsx/releases), [Turbo](https://github.com/vercel/turborepo/releases), [shadcn](https://github.com/shadcn-ui/ui/releases), [Tailwind lint plugin](https://github.com/schoero/eslint-plugin-better-tailwindcss/releases), [Varlock](https://github.com/dmno-dev/varlock/releases) shell quoting and environment handling, and [Fallow](https://github.com/fallow-rs/fallow/releases) audit diagnostics. The current imports, utilities, codegen and config remain valid. Fallow v3 wrapper stays in place. TypeScript declaration packages do not provide individual GitHub release notes; upstream DefinitelyTyped history and installed declaration compatibility are the available review paths, not a separately versioned migration guide.
- **Transitives:** lockfile resolution touches 327 package identities, including new Next image optimizer platform packages, better-call 1.4.6, PostHog core 1.73.3, DOMPurify 3.5.1 (security fix) and esbuild 0.28.2. Kept existing security overrides and reviewed peer/patch resolution; no blanket transitive major override. Separate Dependabot items (including older node-forge, terser and cross-spawn resolutions) are not represented as fully remediated by this upgrade.

## Deferred versions

The existing 24-hour minimum release age remains authoritative. The following newer releases were outside the cutoff (versions between the selected and the latest may also be too young):

| Package | Deferred latest |
| --- | --- |
| oRPC client/server/TanStack Query | 1.17.4 |
| Lucide React / React Native | 1.93.0 |
| Next.js | 16.5.2 |
| PostHog JS / Node | 1.463.0 / 6.10.1 |
| Vite+ / core alias | 1.11.0 / 8.4.4000 |
| Turbo | 2.11.16 |
| Hono Node adapter | 2.1.13 |
| Babel runtime / transform parameters | 8.1.8 (also incompatible with SDK 58) |
| React Native / Metro config | 0.89.1 (also incompatible with SDK 58) |
| React Native Worklets | 0.14.2 (also incompatible with SDK 58) |

**Security follow-up:** [Next.js 16.5.2](https://github.com/vercel/next.js/releases/tag/v16.5.2) includes security fixes and becomes age-eligible at 18:55 UTC on December 16; prioritize it promptly after that point, without adding an exception.

Compatibility/channel deferrals independent of age:

- Expo SDK 59 and its associated modules are on the next channel, not the stable SDK 58 line. Keep all Expo packages on stable 58.
- Babel 8 is not compatible with Expo 58's Babel 7 preset and its peers. Keep runtime and transforms on eligible 7.x.
- Expo 58.1.3's native matrix pins RN and Metro config 0.88.2 rather than eligible 0.89.0; Gesture Handler 3.3.0 rather than 3.5.1; Reanimated 4.7.1 rather than 4.8.1 (requires Worklets 0.14); Worklets 0.13.0 rather than 0.14.1; SVG 15.16.0 rather than 15.16.2; React Native Web 0.21.4 rather than 0.22.0. React Native WebView stays on stable 14.0.1 (higher numeric versions are not the stable latest channel).
- Expo's expected React/React DOM 19.3.0 and TypeScript ~6.0.3 differ from the existing shared 19.3.1 and 7.0.2. Retain the shared versions rather than introduce a downgrade or split; the native documentation records these pre-existing exceptions.
- Final `pnpm outdated -r --format json` reports six intentionally SDK-aligned packages (RN, Metro config, Gesture Handler, Reanimated, SVG, React Native Web), not unexplained pending stable upgrades.

## Validation

| Check | Result |
| --- | --- |
| Node 24.11.1 / pnpm 12.29.0 frozen install | Passed, including unchanged supply-chain checks and lock bootstrap. |
| `pnpm check` / `pnpm lint` | Passed; two non-blocking Next image warnings in test mocks. |
| `pnpm run check-types` | Passed: root, web, native and server. |
| `pnpm test` | 195 files, 1,527 passing tests, including both patch suites, two new registration-error cases and the new Hono regression. Eight DB files (40 tests) skipped in this run and validated separately. |
| Disposable PostgreSQL 16.16 migration and integration tests | Passed: migrated fresh loopback-only database, then 8 files / 40 tests. No production data. |
| `pnpm fallow --base origin/main` | Passed, no new findings; 14 inherited findings excluded by existing gate. |
| `pnpm build` | Passed including prerendering all 23 static pages, using a local Hono server, disposable DB and synthetic TMDB responses. |
| Expo exports: web, iOS, Android | All passed with Metro (two workers per export). These are JS/assets exports, not signed platform builds or device tests. |
| Expo dependency version check | Nonzero only for the existing shared React, React DOM and TypeScript version exceptions above. |
| Playwright collection | Passed: web 146 tests / 34 files; native 198 tests / 23 files. |
| Browser/integration smoke tests | **Blocked**: Chromium/WebKit downloads denied (HTTP 403 on Playwright CDN), no installed executable. Web auth/hydration E2E attempted (initial managed build could not fetch fonts with Turbo strict env); native account-security E2E attempted using the exported SPA and failed at browser launch; 11 remaining tests did not run. No browser pass claimed. |
| Outdated check and diff review | Outdated command exited 1 for the six intentional Expo matrix deferrals; `git diff --check` flags literal unified-diff context lines (space followed by the upstream tab indent) in the adapted passkey patch. All other changes and the actual patched upstream source pass whitespace checks; kept valid context rather than weakening checks or changing upstream indentation. |

The full production build is verified with disposable fixtures, not a live TMDB account. Initial builds could not fetch fonts under Turbo's strict environment or reach a local API; using Turbo's supported loose environment option **only for local validation** retained the configured proxy/CA, and running local services resolved the upstream prerender dependency. The first fixture build also triggered Varlock's secret scan due to a short synthetic CI token matching ordinary output; a unique randomly generated fictitious token resolved this, with the leak scan enabled and passing. No project environment, policy, production secrets or deployment settings were changed. The Playwright CDN cannot be reached in this environment, so CI/browser and physical-device smoke tests remain important review steps.

No deployment, production migration, dependency-skill approval or merge was performed. Direct Git push in this environment has no credential helper; the authenticated GitHub integration is used to publish the same verified Git tree instead.

## PR #419 follow-up (December 16)

- [GitHub E2E job](https://github.com/emmut/movies/actions/runs/49746139478/job/153246125496) initially stopped after one persistent failure, 11 flaky tests and 34 passes. The emoji test forced every font in the computed family list, including Next's generated local Arial fallback; a missing unrelated font can reject with `NetworkError` even when emoji render correctly. Now load only the bundled emoji font when testing that fallback, wait for layout and font readiness, and keep the actual CDP glyph-source and color assertions.
- Next 16.5's [preserved UI state](https://nextjs.org/docs/app/guides/preserving-ui-state) retains hidden Activity trees. Scope result-grid locators to the visible tree and make the pagination scroll helper ignore hidden results, with a specific unit regression test. The Discover tag tests now wait for nuqs's asynchronous URL update, not only its optimistic UI, and assert the exact surviving/restored keyword IDs.
- The [Better Auth passkey package](https://www.npmjs.com/package/@better-auth/passkey/v/1.7.30) still loses the original WebAuthn exception when normalizing errors. Its shared passthrough code alone cannot distinguish a dismissed browser prompt (`NotAllowedError`) from an unexpected security or device failure. The patch remains necessary for correct error handling; checked the published stable tarball and retained the patch regression suite. Addressed the Greptile review by replacing the nested conditional expectation with explicit cases and using braces.
- The Railway preview bot reported a failed daily maintenance run. Read-only logs show the first IMDb insertion failed shortly before the preview PostgreSQL container woke and became ready; the huge SQL error obscured the driver message. IMDb ingestion now uses the existing bounded database-readiness helper, closes its pool even on failure, and logs the underlying error. Tests cover waiting before downloading, exhausted readiness and failed inserts. This is a likely explanation supported by the timestamps, not a confirmed driver-level diagnosis; no production DB, cron settings or Railway deployment were changed.

Follow-up validation: frozen install passed; formatting/lint and root/web/native/server types passed; 196 unit/patch files (1,531 tests) passed, 40 database tests skipped in the regular run, then all eight files / 40 tests passed against a freshly migrated disposable PostgreSQL 16.16 database; Fallow found no new issues (14 inherited). The production Next.js build passed (23 static pages) using local services and synthetic TMDB data; Playwright collected 146 tests. A standalone Chromium 158 diagnostic with the repository's Noto Color Emoji font reproduced the old whole-stack `NetworkError`, and the focused new load resolved with CDP identifying three custom emoji glyphs. The real production app then passed eight targeted Chromium 158 Playwright tests on synthetic TMDB data: both native and bundled emoji rendering, keyword add/remove/back navigation at 1920/1280/390px and three Discover deep-link/media-toggle tests. The local browser is not the exact CI version; WebKit and the remainder of the live-data browser suite were not run locally. Full CI is required to exercise the exact configured browsers and live upstream data.
