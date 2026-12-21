import 'server-only';
import { fromPromise } from '@movies/api/effect-errors';
import { Preferences } from '@movies/api/effect-services';
import type { PreferencesService } from '@movies/api/effect-services';
import { createUserPreferenceStore } from '@movies/db/user-preferences';
import { requireDatabase, Database } from '@movies/services/database';
import { readWatchProviders, toProviderChoices } from '@movies/services/watch-provider-options';
import { Effect, Layer } from 'effect';

import { Tmdb } from './tmdb-reader';

const missingDatabase = requireDatabase('Account preferences');

/** Session-scoped preferences backed by the same account rows web reads. */
export const preferencesLayer = Layer.effect(
  Preferences,
  Effect.gen(function* () {
    const tmdb = yield* Tmdb;
    const { db: database } = yield* Database;
    function providerOptions(input: Parameters<PreferencesService['providerOptions']>[0]) {
      return readWatchProviders(tmdb, 'movie', input.region).pipe(Effect.map(toProviderChoices));
    }
    if (!database) {
      return {
        region: missingDatabase,
        setRegion: missingDatabase,
        providers: missingDatabase,
        setProviders: missingDatabase,
        providerOptions,
      } satisfies PreferencesService;
    }
    const store = createUserPreferenceStore(database);
    return {
      providerOptions,
      providers(userId) {
        return fromPromise(() => store.readProviders(userId)).pipe(
          Effect.map((providerIds) => ({ providerIds })),
        );
      },
      setProviders(userId, input) {
        return fromPromise(() => store.writeProviders(userId, input.providerIds)).pipe(
          Effect.map((providerIds) => ({ providerIds })),
        );
      },
      region(userId) {
        return fromPromise(() => store.readRegion(userId)).pipe(
          Effect.map((region) => ({ region })),
        );
      },
      setRegion(userId, input) {
        return fromPromise(() => store.writeRegion(userId, input.region)).pipe(
          Effect.map((region) => ({ region })),
        );
      },
    } satisfies PreferencesService;
  }),
);
