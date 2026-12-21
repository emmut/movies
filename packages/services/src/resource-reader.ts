import 'server-only';
import { OperationError } from '@movies/api/effect-errors';
import { Effect, Predicate } from 'effect';
import type { z } from 'zod';

import { type Tmdb, decode, mapTmdbNotFound } from './tmdb-reader';

/** Validate full resources before returning them through the API. */
export function resourceReader(tmdb: Tmdb['Service']) {
  return Effect.fnUntraced(function* <T>(path: string, schema: z.ZodType<T>, expectedId: number) {
    const value = yield* tmdb.request<unknown>(path).pipe(Effect.mapError(mapTmdbNotFound));
    const hasOwnId = Predicate.hasProperty(value, 'id') && Object.hasOwn(value, 'id');
    if (hasOwnId && value.id !== expectedId) {
      return yield* new OperationError({
        cause: new Error('Upstream resource identifier mismatch'),
      });
    }
    return yield* decode(schema, value);
  });
}
