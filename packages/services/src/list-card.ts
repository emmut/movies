import 'server-only';
import { OperationError } from '@movies/api/effect-errors';
import { Effect } from 'effect';

import { tmdbCardSchema, toMediaCard } from './media-card';
import type { createTmdbReader } from './tmdb-reader';

/** Hydrate a persisted title without trusting the upstream resource identity. */
export const hydrateListCard = Effect.fnUntraced(function* (
  tmdb: ReturnType<typeof createTmdbReader>,
  row: { id: string; resourceId: number },
  resourceType: 'movie' | 'tv',
) {
  const raw = yield* tmdb.read(tmdbCardSchema, '/' + resourceType + '/' + row.resourceId);
  if (raw.id !== row.resourceId) {
    return yield* new OperationError({ cause: new Error('Unexpected title identifier') });
  }
  return { ...toMediaCard(raw, resourceType), listItemId: row.id };
});
