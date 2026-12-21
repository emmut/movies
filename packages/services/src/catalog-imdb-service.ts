import 'server-only';
import { fromPromise, type OperationError } from '@movies/api/effect-errors';
import type { CatalogService } from '@movies/api/effect-services';
import { imdbIdSchema, type ImdbRating } from '@movies/api/imdb';
import { createImdbRatingStore } from '@movies/db/imdb-ratings';
import { Context, Effect, Layer } from 'effect';
import { z } from 'zod';

import { Database } from './database';
import { Tmdb, decode } from './tmdb-reader';

const titleMatchSchema = z.object({ id: z.number().int().positive() });
const titleResultsSchema = z.object({
  movie_results: z.array(titleMatchSchema),
  tv_results: z.array(titleMatchSchema),
});
const externalIdsSchema = z.object({ imdb_id: imdbIdSchema.nullable().default(null) });

export class ImdbRatings extends Context.Service<
  ImdbRatings,
  {
    read(id: string): Effect.Effect<ImdbRating | null, OperationError>;
  }
>()('@movies/services/ImdbRatings') {
  static readonly layer = Layer.effect(
    ImdbRatings,
    Effect.gen(function* () {
      const { db } = yield* Database;
      if (!db) {
        return ImdbRatings.of({ read: () => Effect.succeed(null) });
      }
      const store = createImdbRatingStore(db);
      return ImdbRatings.of({ read: (id) => fromPromise(() => store.read(id)) });
    }),
  );
}

export const catalogImdb = Effect.gen(function* () {
  const tmdb = yield* Tmdb;
  const ratings = yield* ImdbRatings;
  return {
    rating({ imdbId }) {
      return ratings.read(imdbId);
    },
    resolveImdb: Effect.fn('Catalog.resolveImdb')(function* ({ imdbId }) {
      const id = yield* decode(imdbIdSchema, imdbId);
      const results = yield* tmdb.read(titleResultsSchema, `/find/${id}`, {
        searchParams: { external_source: 'imdb_id' },
      });
      if (results.movie_results[0]) {
        return { id: results.movie_results[0].id, type: 'movie' };
      }
      if (results.tv_results[0]) {
        return { id: results.tv_results[0].id, type: 'tv' };
      }
      return null;
    }),
    imdb: Effect.fn('Catalog.imdb')(function* (input) {
      const { imdb_id: id } = yield* tmdb.read(
        externalIdsSchema,
        `/${input.type}/${input.id}/external_ids`,
      );
      if (!id) {
        return { url: null, rating: null, ratingUnavailable: false };
      }
      const url = `https://www.imdb.com/title/${id}/`;
      return yield* ratings.read(id).pipe(
        Effect.map((rating) => ({ url, rating, ratingUnavailable: false })),
        Effect.catch(({ cause }) =>
          Effect.logError('Could not load IMDb rating').pipe(
            Effect.annotateLogs({ err: cause, ...input }),
            Effect.as({ url, rating: null, ratingUnavailable: true }),
          ),
        ),
      );
    }),
  } satisfies Pick<CatalogService, 'imdb' | 'resolveImdb' | 'rating'>;
});
