import 'server-only';
import { OperationError } from '@movies/api/effect-errors';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { Effect, Predicate } from 'effect';
import type { z } from 'zod';

import { createTmdbReader, decode, mapTmdbNotFound } from './tmdb-reader';

/** Validate full resources before returning them through the API. */
export function createResourceReader(fetchTmdb: TmdbFetch) {
  const tmdb = createTmdbReader(fetchTmdb);
  return Effect.fnUntraced(function* <T>(path: string, schema: z.ZodType<T>, expectedId: number) {
    const value = yield* tmdb.request<unknown>(path).pipe(Effect.mapError(mapTmdbNotFound));
    if (
      Predicate.hasProperty(value, 'id') &&
      Object.hasOwn(value, 'id') &&
      value.id !== expectedId
    ) {
      return yield* new OperationError({
        cause: new Error('Upstream resource identifier mismatch'),
      });
    }
    return yield* decode(schema, value);
  });
}
