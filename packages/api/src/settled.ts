import { Effect, Result } from 'effect';

/** Keep successful lookups in input order when individual resources may be unavailable. */
export function fulfilledValues<T, A, E, R>(
  items: readonly T[],
  read: (item: T) => Effect.Effect<A, E, R>,
): Effect.Effect<A[], never, R> {
  return Effect.all(items.map(read), { mode: 'result', concurrency: 'unbounded' }).pipe(
    Effect.map((results) => results.filter(Result.isSuccess).map((result) => result.success)),
  );
}
