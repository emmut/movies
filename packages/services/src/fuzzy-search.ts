import 'server-only';
import { fromPromise } from '@movies/api/effect-errors';
import type { SearchSources } from '@movies/api/search-engine';
import { createSearchIndexReader } from '@movies/db/search-index';
import { Context, Effect, Layer } from 'effect';

import { Database } from './database';

export class FuzzySearch extends Context.Service<FuzzySearch, SearchSources['fuzzy']>()(
  '@movies/services/FuzzySearch',
) {
  static readonly layer = Layer.effect(
    FuzzySearch,
    Effect.gen(function* () {
      const { db } = yield* Database;
      if (!db) {
        return FuzzySearch.of(() => Effect.succeed([]));
      }
      const { searchIndexFuzzy } = createSearchIndexReader(db);
      return FuzzySearch.of((query, options) =>
        fromPromise(() => searchIndexFuzzy(query, options)),
      );
    }),
  );
}
