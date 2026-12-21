import 'server-only';
import type { CatalogTitleInput } from '@movies/api/catalog-support';
import { fromPromise } from '@movies/api/effect-errors';
import { imdbIdSchema, type ImdbRatingReader } from '@movies/api/imdb';
import type { CatalogService } from '@movies/api/router';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { Effect } from 'effect';
import { z } from 'zod';

import { createTmdbReader, decode } from './tmdb-reader';

const titleMatchSchema = z.object({ id: z.number().int().positive() });
const titleResultsSchema = z.object({
  movie_results: z.array(titleMatchSchema),
  tv_results: z.array(titleMatchSchema),
});
const externalIdsSchema = z.object({ imdb_id: imdbIdSchema.nullable().default(null) });
export type CatalogImdbOptions = {
  readRating?: ImdbRatingReader;
  onRatingError?: (error: unknown, input: CatalogTitleInput) => void;
};

export function createCatalogImdbService(
  fetchTmdb: TmdbFetch,
  options: CatalogImdbOptions = {},
): Pick<CatalogService, 'imdb' | 'resolveImdb' | 'rating'> {
  const tmdb = createTmdbReader(fetchTmdb);
  const { readRating, onRatingError } = options;
  return {
    rating({ imdbId }) {
      return readRating ? fromPromise(() => readRating(imdbId)) : Effect.succeed(null);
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
      if (!readRating) {
        return { url, rating: null, ratingUnavailable: false };
      }
      return yield* fromPromise(() => readRating(id)).pipe(
        Effect.map((rating) => ({ url, rating, ratingUnavailable: false })),
        Effect.catch(({ cause }) =>
          Effect.sync(() => {
            onRatingError?.(cause, input);
            return { url, rating: null, ratingUnavailable: true };
          }),
        ),
      );
    }),
  };
}
