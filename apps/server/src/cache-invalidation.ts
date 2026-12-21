import 'server-only';
import { fromPromise, OperationError } from '@movies/api/effect-errors';
import type { MutationEvent } from '@movies/api/mutation-effects';
import { cacheEventHeaders } from '@movies/auth/cache-events';
import { Effect, Schedule } from 'effect';

type Options = {
  fetcher?: typeof fetch;
  onError: (error: unknown, event: MutationEvent) => void;
};
const deliveryRetry = Schedule.recurs(2).pipe(
  Schedule.addDelay(({ attempt }) => Effect.succeed(attempt * 250)),
);

/** A cache outage must never turn an already committed write into a retryable RPC failure. */
export function createCacheInvalidator(webUrl: string, secret: string, options: Options) {
  const fetcher = options.fetcher ?? fetch;
  const deliver = Effect.fnUntraced(function* (body: string) {
    const response = yield* fromPromise((signal) =>
      fetcher(new URL('/api/internal/invalidate', webUrl), {
        method: 'POST',
        headers: cacheEventHeaders(body, secret),
        body,
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(5_000)]),
      }),
    );
    if (!response.ok) {
      return yield* new OperationError({
        cause: new Error(`Web cache invalidation returned ${response.status}`),
      });
    }
  });

  return Effect.fn('CacheInvalidation.deliver')(function* (event: MutationEvent) {
    yield* deliver(JSON.stringify(event)).pipe(
      Effect.retry(deliveryRetry),
      Effect.catch(({ cause }) => Effect.sync(() => options.onError(cause, event))),
    );
  });
}
