import 'server-only';
import { fromPromise, fromSync, NotFound, type OperationError } from '@movies/api/effect-errors';
import { type TmdbFetch, type TmdbFetchOptions, TmdbRequestError } from '@movies/api/tmdb-fetch';
import { Context, Effect, Layer } from 'effect';
import type { z } from 'zod';

export function decode<A>(schema: z.ZodType<A>, input: unknown) {
  return fromSync(() => schema.parse(input));
}

function bindTmdb(fetchTmdb: TmdbFetch) {
  function request<A>(path: string, options?: TmdbFetchOptions) {
    return fromPromise(() => fetchTmdb<A>(path, ...(options === undefined ? [] : [options])));
  }

  function read<A>(schema: z.ZodType<A>, path: string, options?: TmdbFetchOptions) {
    return request<unknown>(path, options).pipe(Effect.flatMap((data) => decode(schema, data)));
  }

  return { request, read, fetch: fetchTmdb };
}

export class Tmdb extends Context.Service<Tmdb, ReturnType<typeof bindTmdb>>()(
  '@movies/services/Tmdb',
) {
  static layer(fetchTmdb: TmdbFetch) {
    return Layer.sync(Tmdb, () => bindTmdb(fetchTmdb));
  }
}

export function mapTmdbNotFound(error: OperationError, message?: string) {
  if (error.cause instanceof TmdbRequestError && error.cause.status === 404) {
    return new NotFound(message === undefined ? {} : { publicMessage: message });
  }
  return error;
}
