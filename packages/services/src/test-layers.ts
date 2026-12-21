import { fromPromise } from '@movies/api/effect-errors';
import { Catalog, Search } from '@movies/api/effect-services';
import type { ImdbRatingReader } from '@movies/api/imdb';
import type { SearchIndexHit, SearchIndexOptions } from '@movies/api/search-index-model';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { Effect, Layer, Logger } from 'effect';

import { ImdbRatings } from './catalog-imdb-service';
import { catalogLayer } from './catalog-service';
import { FuzzySearch } from './fuzzy-search';
import { searchLayer } from './search-service';
import { Tmdb } from './tmdb-reader';
import { readWikidataClaims, Wikidata } from './watch-links-service';

export function tmdbFixture<A>(program: Effect.Effect<A, never, Tmdb>, fetcher: TmdbFetch) {
  return Effect.runSync(program.pipe(Effect.provide(Tmdb.layer(fetcher))));
}

export function catalogFixture(fetcher: TmdbFetch, readRating?: ImdbRatingReader) {
  const dependencies = Layer.mergeAll(
    Wikidata.layer(readWikidataClaims),
    Layer.succeed(ImdbRatings, {
      read: (id) => (readRating ? fromPromise(() => readRating(id)) : Effect.succeed(null)),
    }),
  );
  return tmdbFixture(
    Catalog.pipe(Effect.provide(catalogLayer.pipe(Layer.provide(dependencies)))),
    fetcher,
  );
}

type FuzzyReader = (query: string, options: SearchIndexOptions) => Promise<SearchIndexHit[]>;

export function searchFixture(fetcher: TmdbFetch, fuzzy?: FuzzyReader) {
  const index = Layer.succeed(FuzzySearch, (query, options) =>
    fuzzy ? fromPromise(() => fuzzy(query, options)) : Effect.succeed([]),
  );
  return tmdbFixture(Search.pipe(Effect.provide(searchLayer.pipe(Layer.provide(index)))), fetcher);
}

export function testLogger(log: (record: ReturnType<typeof Logger.formatStructured.log>) => void) {
  return Logger.layer([Logger.map(Logger.formatStructured, log)]);
}
