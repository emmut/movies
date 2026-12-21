import 'server-only';
import type { MovieDetails } from '@movies/api/tmdb-types/movie';
import type { TvDetails } from '@movies/api/tmdb-types/tv-show';
import type { TitleSource } from '@movies/db/title-sync';
import { Context, Effect, Layer } from 'effect';

import { Tmdb } from './tmdb-reader';

export class TmdbTitleSource extends Context.Service<TmdbTitleSource, TitleSource>()(
  '@movies/services/TmdbTitleSource',
) {
  // Drizzle's shared write-through and cron code can use the same Promise interface.
  static readonly layer = Layer.effect(
    TmdbTitleSource,
    Tmdb.pipe(
      Effect.map(({ fetch }) =>
        TmdbTitleSource.of({
          movieDetails: (id) => fetch<MovieDetails>('/movie/' + id),
          tvDetails: (id) => fetch<TvDetails>('/tv/' + id),
          movieWatchProviders: (id) => fetch('/movie/' + id + '/watch/providers'),
          tvWatchProviders: (id) => fetch('/tv/' + id + '/watch/providers'),
        }),
      ),
    ),
  );
}
