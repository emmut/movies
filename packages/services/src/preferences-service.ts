import 'server-only';
import { fromPromise } from '@movies/api/effect-errors';
import type { PreferencesService } from '@movies/api/router';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { createUserPreferenceStore } from '@movies/db/user-preferences';
import { requireDatabase, type Database } from '@movies/services/database';
import { readWatchProviders, toProviderChoices } from '@movies/services/watch-provider-options';
import { Effect } from 'effect';

import { createTmdbReader } from './tmdb-reader';

const missingDatabase = requireDatabase('Account preferences');

/** Session-scoped preferences backed by the same account rows web reads. */
export function createPreferencesService(
  database: Database | undefined,
  fetchTmdb: TmdbFetch,
): PreferencesService {
  const tmdb = createTmdbReader(fetchTmdb);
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
    };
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
      return fromPromise(() => store.readRegion(userId)).pipe(Effect.map((region) => ({ region })));
    },
    setRegion(userId, input) {
      return fromPromise(() => store.writeRegion(userId, input.region)).pipe(
        Effect.map((region) => ({ region })),
      );
    },
  };
}
