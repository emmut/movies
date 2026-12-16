# Movies native

The homepage and core movie/TV details, built with the reference project's architecture, upgraded to Expo SDK 58, Expo Router, HeroUI Native/Uniwind and TanStack Query setup.

## Run

From the repository root:

1. `pnpm install`
2. Copy `apps/server/.env.example` to `apps/server/.env` and set `MOVIE_DB_ACCESS_TOKEN` (the same server token used by the web app).
3. Copy `apps/native/.env.example` to `apps/native/.env`.
4. Run `pnpm dev` to start Docker, the web app, the API server, and Expo together. To run just the native services, use `pnpm dev:api` and `pnpm dev:native` in separate terminals.
5. Open the Expo development server in Expo Go, an iOS simulator, an Android emulator, or press `w` for the browser.

Leave the public URL overrides empty for local development. The app derives port 3001 (API) from the current browser hostname or Expo's advertised host. All primary/More menu destinations are native; the legacy EXPO_PUBLIC_WEB_URL setting is no longer used. A changing Wi-Fi address no longer requires editing `.env`. Explicit URLs still override detection; set these for deployment, an Expo tunnel, or separately hosted services. Restart Expo after changing env values. Public variables contain URLs only; the TMDB token stays in `apps/server/.env`.

The native dev commands clear Metro's cache at startup. After dependency changes, stale pnpm paths can make Uniwind's React Native wrapper import itself and crash before registration with `Cannot read property 'select' of undefined`. Stop Expo and restart `pnpm dev:native` if an already running server shows this error.

For Expo Go, keep your phone and computer on the same network and scan the current terminal QR code. The phone must be able to reach Expo on port 8081, the API on port 3001 and web/auth on port 3000. A saved link with an old IP will not load. A tunnel for Expo does not tunnel the API or web/auth: supply explicit reachable API and web URLs when using one.

The API defaults to port 3001. Local development permits localhost and private LAN browser origins. Set `CORS_ORIGIN` to the exact browser origin in production; an explicit value overrides the development allowlist. Native requests do not require browser CORS. Catalog reads are public. Native sign-in uses the public web auth origin, which proxies Better Auth to Hono; configure the native `EXPO_PUBLIC_WEB_URL` and server `BETTER_AUTH_URL` to that same origin.

## Current behavior

- Daily trending movie and TV cards, and all six homepage media rows in the web app's order.
- Region selection using the same supported regions and Sweden default as web. Each region gets its own query cache. Signed-in users read/save the shared account region; signed-out selection lasts for the app session. More → Settings provides an explicit-save account region form.
- Upcoming movies exclude titles already playing in the selected region.
- Web popcorn branding and stone palette, trending backdrop/title overlays, and bordered 2:3 posters with touch-visible title/year/rating and yellow Movie/red TV Show badges.
- Virtualized horizontal poster rows with optimized Expo images, missing-image/date fallbacks, shared upward rating rounding, safe areas, and system light/dark appearance.
- Independent loading, empty, error/retry states; pull-to-refresh; refetch when returning to the app.
- Movie and TV taps open native stack routes with back navigation. Homepage region and scroll context survive return navigation.
- Core detail artwork, title/tagline, badges and regional certification, TMDB ratings/votes, overview, movie financial/runtime facts and TV season/episode/network facts. Missing titles and upstream outages have distinct states.
- Trailers open an embedded player in a native sheet; closing unmounts playback. WebView uses the installed app ID for YouTube identification; actual device playback remains unverified.
- Regional free/streaming/rent/buy providers, watch links and attribution, plus native similar/recommendation rows. Supporting sections retry independently; provider-region and scroll context survive related-title back navigation.
- Genre taps open native discovery, with shared filters, sort options, selected watch region and pagination.
- Native Search handles all/movie/TV/person results, shared ranking/fuzzy fallback, pagination and contextual detail/back navigation.
- Native person pages include artwork, biography, facts, aliases, source links and canonical movie/TV filmography.
- Settings saves the shared account region and streaming-service preferences, with explicit save/clear, regional choices, missing/broken-logo fallbacks and retryable loading/save errors. Discover applies URL provider selections before saved account defaults, matching web.
- Private preference query keys include the account identity, so late saves from a previous session cannot seed another account’s cache.
- Movie director/writer credits and movie/TV cast use portrait cards and native person links in every source stack, with independent loading/retry and missing-photo fallbacks.
- Expandable movie/TV review previews and paginated native review pages preserve their source tab, region and title reading position, with source links and independent loading/retry.
- TV creators share the existing person-card treatment. Movie/TV country pills open native discovery with country/media/region filters; creator/cast → person → filmography retains that region.
- Optional IMDb scores/votes share the web ratings store; native combines them with TMDB, retains source links on missing ratings, and offers independent retry on failure. The API needs the same DATABASE_URL and ingested IMDb table as web for these ratings.
- Account linking and passkey settings are implemented locally; signed-device and release verification remain pending.

Native styling uses Tailwind/Uniwind, including content containers and third-party components adapted with `withUniwind`.

## Environment schemas

The native and API apps follow the reference project's Varlock pattern. Each app owns a `.env.schema`, with `@generateTsTypes(..., exposeEnv=local)` generating its own `src/env.ts`. Import `ENV` directly from that generated module; no hand-written env wrapper or re-export is needed. `pnpm install` generates both modules, and `pnpm env:generate` refreshes them after schema changes. Generated files contain schema types, never secret values; do not edit them.

Expo's Varlock Babel and Metro integrations validate the native schema and inline only public values. The API loads `varlock/auto-load` at its entrypoint before reading `ENV`, validating secrets and coercing the port at startup. The native schema contains only public settings; the API token remains server-only. Empty optional URL overrides retain automatic host detection. Explicit overrides must be HTTP(S) URLs; API browser origins must not include paths, queries or fragments. `PORT` defaults to 3001 and must be an integer from 1 to 65535.

Web now uses its own Varlock schema and generated `ENV`, like native and Hono. Standalone cron scripts retain their separate T3 Env validator. Their validated optional TMDB URL is passed into the shared transport, which has no environment-loading side effects.

## API boundary

`packages/api/home` exports the schemas, card DTO and shared section definitions. `packages/api/router` exports the oRPC router and its client type. Hosts inject `HomeService` and `CatalogService`; clients import the router type only. No React Native, Next.js, env, session, or database dependencies live in the router. `apps/server` supplies the TMDB implementation and Hono transport. The existing web app retains its cached fetchers, uses the shared section definitions and retrying TMDB transport, and can migrate procedure by procedure later. Consumers import shared definitions and the transport directly from `@movies/api`; app-local compatibility re-exports are not used.

`home.list`, `home.trending`, `catalog.details`, `catalog.trailer`, `catalog.providers`, `catalog.credits`, `catalog.reviews`, `catalog.imdb` and `catalog.related` are exposed. Catalog contracts validate positive safe-integer IDs, supported media/regions and normalized outputs; core upstream records are validated before mapping. Certification, trailer selection and currency/runtime formatting have canonical shared implementations consumed directly by web and native/Hono. Native discovery reads and filter options are exposed through `discovery.list` and `discovery.options`. Search and person reads use the shared canonical engine and filmography rules. Native sign-in, anonymous sessions, OAuth returns and sign-out are implemented; account linking and capability-aware passkey workflows are implemented locally; Watchlist, Watched and custom lists are implemented. Private region/provider procedures use the shared account store; saved providers are Discover defaults. Set the API's optional DATABASE_URL to the same migrated database as web to enable fuzzy index matching; otherwise search uses TMDB.

## Hosting

Railway runs the API as the `api` service in production and every PR environment. It installs the workspace, starts `@movies/server` with tsx and checks `/health`. It shares the environment's database and TMDB token with web, and hosts Better Auth with the shared `@movies/auth` factory. `CORS_ORIGIN` stays unset because native requests send no browser origin. After each config apply, the infra workflow generates a `*.up.railway.app` domain for the API if it has none (`railway domain list --service api` shows it). Build native against a hosted API by setting `EXPO_PUBLIC_SERVER_URL` to that domain. When changing these build-time URLs, clear Metro’s transform cache (`expo export --clear` or `expo start --clear`) so a previous local bundle cannot reuse old inlined settings.

## Verify

Run the root lint, typecheck, test and Fallow commands; `pnpm check-types` also checks the native and server workspaces. API transport/service tests run with the root Vitest suite.

`pnpm --filter @movies/native test:e2e` exports the app and runs mobile-viewport browser tests against mocked oRPC responses, including region changes, native movie/TV deep links, back navigation/scroll restoration, missing optional data, loading, errors/retry/not-found and empty homepage results. The preview uses a single-page export and a local server at port 8083 that serves its index for HTML deep links. Browser hosting must supply the same SPA fallback. Install Chromium first with `pnpm exec playwright install chromium`. This verifies the React Native web runtime; device/simulator smoke testing remains separate.

## Decisions and roadmap

See [the committed session decisions and full feature parity plan](../../docs/native-app-roadmap.md). The goal is complete web feature parity with a recognizable shared product design, using native navigation and controls where appropriate. The homepage recognition slice has been compared with live web data in both themes; core catalog navigation is implemented; quick actions, the remaining catalog sections, full app navigation and device verification remain unfinished. See [the workflow parity checklist and verification evidence](../../docs/native-app-parity.md). The setup reference is `/home/emmut/code/movies-app-example`; consult its integration/configuration files when diagnosing problems, then verify behavior locally.

### Bottom navigation

Native uses Expo Router's system tabs: Home, Discover, Search and More (ellipsis), with SF Symbols on iOS and Material symbols on Android. iOS 26 supplies the standard Liquid Glass appearance; earlier iOS and Android use their own system tab bars. Movie/TV details stay in Home's nested native stack. The browser export uses a preview dock and does not demonstrate native glass rendering.

Discover is a native grid and filter workflow with its own detail stack. Search has native result and detail/person stacks. More opens Sign in, Settings, Watchlist, Watched and Lists natively. Settings ports account region and streaming-service preferences. System lists support movie/TV counts, provider/region filters, pagination, manual ordering and detail/quick-add actions. Contextual More details preserve list navigation. Account linking and passkey sections are implemented locally. Custom lists support create/edit/delete, allowed emoji, mixed movie/TV/person items, counts, pagination, regional provider filters and ordering. Detail/poster pickers include create-and-add. Bundle and browser checks do not replace real device verification.

Movie/TV detail headers use native Liquid Glass when available, with a native material fallback on older iOS. Screens avoid an extra bottom safe-area backing and let scrollable content extend behind the native bar. App path aliases (`@native/`, `@server/`) resolve consistently through TypeScript, Metro and the root test runner.

## Native identity

Set `BETTER_AUTH_URL=http://localhost:3000` in `apps/server/.env`, with the existing `BETTER_AUTH_SECRET`, shared `DATABASE_URL` and Discord/GitHub credentials. This URL is the public web origin for cookies, OAuth callbacks and passkey RP identity; Next proxies its existing auth paths to Hono. Native uses `EXPO_PUBLIC_WEB_URL` for all Better Auth calls and `EXPO_PUBLIC_SERVER_URL` for product RPCs. Expo’s browser proxy and the provider callback must share the web origin so the OAuth state cookie is available. Restart the API after changes. A catalog-only local API may omit auth configuration; production requires it. See [the auth-host migration](../../docs/shared-api.md#migrating-the-auth-host).

Hono hosts Better Auth and owns social credentials, session revocation, rate limits, passkeys and anonymous watchlist migration. Web proxies its public auth routes to Hono, keeping the existing provider callbacks and browser state cookies on the web origin. The Expo plugin allows the Movies app scheme; local browser/Expo Go origins are admitted only during development. Hono's identity RPC verifies each request's cookie locally with cookie-cache bypass and exposes public identity fields, never session tokens. Private procedures use this verified identity instead of caller-provided user IDs.

Auth requests arriving directly at Hono use its trusted ingress IP (`AUTH_IP_SOURCE=socket` locally, `railway` behind Railway ingress). Browser and native sign-in use Next's auth proxy, which signs the original IP with `AUTH_PROXY_SECRET` matching web's signing key. Hono rejects tampered/expired assertions and strips unsigned caller-selected IPs. These signatures authenticate service metadata, not user sessions; Better Auth validates those locally.

Native uses the official Better Auth Expo client and Expo SecureStore, with manually forwarded secure cookies on RPC requests and the platform cookie jar disabled. The browser preview uses credentialed fetches. Account changes clear query caches; sign-out restores the default session region. Passkey sign-in uses Better Auth in browsers and the optional native OS module in signed builds. Expo Go cannot create or authenticate device credentials; metadata management remains available. Physical-device acceptance remains pending.

`pnpm test apps/server/src/auth-transport.test.ts` exercises real Better Auth anonymous sign-in, private RPC ownership and sign-out/revocation with cached session cookies in an in-memory database. `apps/server/src/oauth-state.test.ts` reproduces the cross-host OAuth state failure and verifies the same-origin flow. `packages/auth/src/index.test.ts` checks the shared configuration and passkey options. Device restart, secure storage and real OAuth/provider flows still require device verification.

### Shared preference verification

With local web and API hosts running against the same migrated database, and a native browser export served on port 8083:

```sh
E2E_BASE_URL=http://localhost:3000 PREFERENCE_TEST_API_URL=http://localhost:3001 PREFERENCE_TEST_NATIVE_URL=http://localhost:8083 pnpm exec playwright test e2e/preference-freshness.spec.ts --project chromium
PREFERENCES_TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/movies pnpm test packages/db/src/user-preferences.integration.test.ts packages/db/src/user-provider-preferences.integration.test.ts
```

The browser tests create/delete their own anonymous fixtures and verify actual Hono saves, web focus refresh, native session sharing and reload persistence. The database tests use isolated temporary tables/a private schema and test ownership, clear-all, rollback and concurrent replacements. These tests require explicit local hosts; default CI runs skip the browser integration when the API URL is absent.

Web’s existing private preference caches are browser render caches, not persistent server caches. Returning to the web browser refreshes rendered preferences and its user/home query caches. A continuously visible web page picks up external changes on its next focus/visibility return or explicit refresh; no new invalidation service or secret was introduced. Saved providers outside the current region remain saved until explicitly cleared, as on web. iOS/Android storage/restart and platform controls still need device checks.

### Shared system-list verification

Start web and Hono against the same migrated local database, export native for web with its API URL pointing to the local Hono host, then serve `apps/native/dist` using `python3 e2e/serve.py` from `apps/native` on port 8083.

```sh
E2E_BASE_URL=http://localhost:3000 SYSTEM_LIST_TEST_API_URL=http://localhost:3001 SYSTEM_LIST_TEST_NATIVE_URL=http://localhost:8083 SYSTEM_LIST_TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/movies pnpm exec playwright test e2e/system-list-freshness.spec.ts --project chromium --workers 1
SYSTEM_LIST_TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/movies pnpm test packages/db/src/system-lists.integration.test.ts
```

The cross-client tests use real movie and TV data, Hono mutations, database cache records and web queries. They cover native add/remove/reorder, movie/TV counts, independent Watchlist/Watched state, provider filtering and focus refresh without reloading the web page after a mutation. Cache timestamps are checked immediately after adding, before filtered reads can repair missing availability. RPC interception validates the local API origin and continues requests unchanged; responses are not mocked. Tests record their newly created anonymous account IDs and delete only those anonymous fixtures directly from the local database, including on workflow failure. Real title-cache records remain managed by the existing sync/pruning job.

These are explicit local integration tests and are skipped without all three service/database URL settings. Device interaction, restart and hosted verification remain separate acceptance work.

Custom-list reads/mutations use authenticated `customLists.*` procedures and the same `@movies/db/custom-lists` store as web. The account session determines ownership, and all private query keys include that account. Set `DATABASE_URL` and `BETTER_AUTH_URL` on the API for these workflows. Optional `CUSTOM_LIST_TEST_DATABASE_URL` enables isolated PostgreSQL ordering/ownership/filter checks.

### Signed preview configuration

The `preview` EAS profile creates an internal build (Android APK); `production` targets stores. Configure `EXPO_PUBLIC_SERVER_URL` to an explicit reachable HTTPS API URL and `EXPO_PUBLIC_WEB_URL` to the canonical HTTPS web auth origin for either profile. In production these are `https://api-production-3512ca78.up.railway.app` and `https://movies.emmut.space`. The production profile in `eas.json` supplies `EXPO_PUBLIC_WEB_URL`; keep the existing `EXPO_PUBLIC_SERVER_URL` in the EAS production environment. Preview builds must supply their own matching web/API origins. A new build is required after changing these bundled URLs; configuring another callback or backend domain does not update an installed TestFlight build. Configure `EXPO_PUBLIC_PASSKEY_DOMAIN` to the canonical auth hostname, without scheme or path; iOS adds its webcredentials association while retaining the existing application identity. Expo Go cannot load the optional native passkey module.

### Automatic iOS uploads

`.github/workflows/ios-app-store-connect.yml` builds and uploads the current `main` commit after the **CI** workflow succeeds for a push. It also supports **Run workflow** on `main`, with the same successful-CI requirement. It checks out the tested commit, rejects superseded commits, serializes releases and submits the exact EAS build ID it just created. The upload waits for Expo Submit to finish. Apple still processes the upload, and external TestFlight testers may need Beta App Review. This workflow does not submit for public App Review or release to the App Store. See [Expo's submission documentation](https://docs.expo.dev/submit/ios/).

Before enabling it:

1. Confirm the shipped Bundle ID in **App Store Connect → App Information** and align `app.json` and the shared association identity to it. The currently configured `com.emmut.movies.app` is based on the owner's recollection, not a verified build record.
2. Use the existing Expo project for the TestFlight app. In GitHub repository **Settings → Secrets and variables → Actions**, add the `EXPO_TOKEN` secret using an [Expo access token](https://docs.expo.dev/accounts/programmatic-access/). Add repository variables `EAS_PROJECT_ID` (the existing project's UUID), `EXPO_OWNER` (Expo username or organization), `ASC_APP_ID` (the numeric **Apple ID** in App Store Connect, not the Bundle ID or Team ID), and `IOS_BUNDLE_IDENTIFIER` (the confirmed Bundle ID). CI adds the project linkage and submission app ID to its checkout before uploading that source to EAS; it does not create a new store app or commit generated linkage.
3. Configure production iOS distribution credentials and an App Store Connect API key on that Expo project with `eas credentials --platform ios`. Select the production profile, then **App Store Connect: Manage your API Key → Set up your project to use an API Key for Expo Submit**. The GitHub workflow uses these Expo-managed credentials; Apple private keys are not stored in this repository. Perform an interactive production build first to resolve signing and provisioning requirements, including Associated Domains. [Expo requires this setup before non-interactive builds](https://docs.expo.dev/build/building-on-ci/).
4. Keep `EXPO_PUBLIC_SERVER_URL` in the Expo production environment. Publish the verified website associations before testing native passkeys. The production profile supplies the web auth URL and passkey hostname.
5. Run `eas build:version:set --platform ios --profile production` from `apps/native` using the existing project linkage and initialize its remote build number to the latest number already uploaded to App Store Connect. Production iOS builds now increment it remotely, preventing repeated CI runs from reusing a build number. The visible app version is still managed in `app.json`. See [Expo's version management guide](https://docs.expo.dev/build-reference/app-versions/).
6. Set the GitHub repository variable `IOS_RELEASE_ENABLED=true` after this setup. Until then, the release job is skipped. Enable TestFlight automatic distribution for the desired internal groups in App Store Connect if those testers should receive each processed build automatically.

Do not paste Expo tokens or Apple private keys into chat. Neither a successful unit suite nor this workflow definition establishes that remote signing, Apple processing, or tester access has succeeded. A failed upload can be retried with `eas submit --platform ios --profile production --id <build-id> --non-interactive --wait` using the same project and submission configuration, without rebuilding.

### Native passkey associations

On web configure `PASSKEY_APPLE_TEAM_ID` and comma-separated `PASSKEY_ANDROID_FINGERPRINTS` using the actual signing identities. The public association endpoints remain unavailable until configured. Native and web are configured with `com.emmut.movies.app`, based on the owner's recollection of the TestFlight bundle ID. Confirm the exact Bundle ID in App Store Connect before publishing associations or creating a signed build; the invite URL does not establish it. Do not substitute example signing values. The host must serve both well-known association paths over HTTPS. Also set the same `PASSKEY_ANDROID_FINGERPRINTS` on Hono; the shared auth config derives the Android assertion origins from them.

For production, `eas.json` supplies `EXPO_PUBLIC_PASSKEY_DOMAIN=movies.emmut.space`. The next signed iOS build includes `webcredentials:movies.emmut.space`; EAS must enable the Associated Domains capability and regenerate the provisioning profile when signing that build. The installed TestFlight build does not gain this entitlement from a server deployment.

Use the Apple Developer account's **Membership details → Team ID** for `PASSKEY_APPLE_TEAM_ID`, and confirm the signed app's `application-identifier` is `<Team ID>.com.emmut.movies.app`. For legacy or transferred apps the App ID prefix can differ from the Team ID; verify that identity before publishing the association. Android fingerprints must come from the certificate that signs the installed app: **Play Console → App integrity → App signing key certificate → SHA-256**, rather than the upload certificate. For directly installed EAS APKs, include their release signing certificate too. The comma-separated variable supports multiple certificates during key rotation or distribution through both channels. These identifiers are public; no signing private keys belong in Railway.

After configuration and deployment, check that `https://movies.emmut.space/.well-known/apple-app-site-association` returns the signed iOS application identifier and `https://movies.emmut.space/.well-known/assetlinks.json` returns `com.emmut.movies.app` with the expected fingerprints and `delegate_permission/common.get_login_creds`. Both must return JSON with status 200 over HTTPS without redirects. Publish the associations before installing the new signed build, then verify passkey registration and sign-in on iOS and Android. Association caches can delay changes; a successful document response alone does not verify the device flow.

No EAS project/signing credentials or signed-device acceptance is implied by local exports. Validate account linking, passkey creation/sign-in/deletion, secure-session restart, deep-link return and cancellation on both actual platforms before release. See `docs/native-app-parity.md` for validation evidence and outstanding acceptance.

### Detail-page additions from main #355

Native movie/TV pages now include image/video browsing, themes/keyword discovery, production companies, collections, regional releases and TV season guides with spoiler controls. Seasons/keywords stay in their source tab; source watch region survives title navigation. Series cast uses aggregate roles/episode counts with billed fallback, and movie Full Crew expands to native person links. Web/API/native share the pure selection rules and raw PDP types. Additional supporting data has its own retries. Browser workflows and live local TMDB/API checks are recorded in the parity checklist; signed-device acceptance is still required.

### Expo 58 and store assets

Native uses Expo SDK 58.1 and its compatible React Native 0.88 module versions. React Native 0.88 scroll references use the component instance type; review-list footers follow the updated optional-component type. The Better Auth Expo client is pinned to match the shared 1.7.30 auth stack, and the RN Metro configuration matches 0.88.2. SDK 58 still expects React 19.3.0 and TypeScript ~6.0.3; the shared workspace uses React 19.3.1 and TypeScript 7.0.2, so the Expo version check reports those existing exceptions.

`assets/icon.png` is an opaque square 1024×1024 rendering of the existing web popcorn brand. `assets/adaptive-icon.png` supplies Android's padded transparent foreground; Expo config sets its background separately. Platforms apply their own icon masks. No store registration, signing identity, display-name availability or App Review approval is implied. See the roadmap's identity decision and device acceptance requirements before submission.

The Expo 58 Hermes export exposed oRPC async rest/destructured parameters that the compiler rejected. Explicit Babel parameter/destructuring transforms retain the existing protocol while emitting compatible syntax; web/iOS/Android exports pass with that configuration. Do not remove these transforms without checking the native Hermes exports.

SDK 57 native binaries cannot receive this SDK 58 upgrade as a JavaScript-only update. Install an SDK 58-compatible Expo Go for supported development workflows, or rebuild the development/preview binary with the matching native modules. Signed passkeys still require a custom signed build and the real domain/signing associations.

### Query hooks

Product queries and mutations belong in the shared `packages/api/src/react/use-<domain>-query.ts` modules, imported directly from `@movies/api/react/use-<domain>-query` by both apps. `ApiProvider` supplies each platform’s transport and current account. Screens and components consume named hooks such as `useCatalogDetails(input)` and `useCustomListsDetails(userId, input)`. Hooks own oRPC query options, account-scoped keys, retry policy and pagination placeholders, and return the React Query result directly. Keep rendering, route state and form drafts in components. Input types derive from the shared API client contract. Existing region/session hooks in `lib/preferences.ts` retain their session-store behavior. Better Auth/passkey hooks stay platform-specific because browser and secure native authentication use different clients. See [the shared API architecture](../../docs/shared-api.md).

### Babel configuration

`babel.config.mjs` uses ESM imports and a default export. The pinned Node 24 runtime supports loading this synchronous ESM configuration from Metro. Keep it free of top-level await. Preserve the explicit parameter/destructuring transforms and verify web/iOS/Android exports when changing the config; Hermes requires those transforms for oRPC.
