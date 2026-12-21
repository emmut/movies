import 'server-only';
import { watchProviderIdSchema, type ProviderChoice } from '@movies/api/preferences';
import { tmdbImageUrl } from '@movies/services/media-card';
import { Effect } from 'effect';
import { z } from 'zod';

import type { createTmdbReader } from './tmdb-reader';

const responseSchema = z.object({
  results: z.array(
    z.object({
      provider_id: watchProviderIdSchema,
      provider_name: z.string(),
      logo_path: z.string().nullable(),
      display_priority: z.number().default(0),
    }),
  ),
});

export const readWatchProviders = Effect.fnUntraced(function* (
  tmdb: ReturnType<typeof createTmdbReader>,
  type: 'movie' | 'tv',
  region: string,
) {
  const data = yield* tmdb.read(responseSchema, '/watch/providers/' + type, {
    searchParams: { watch_region: region },
  });
  return data.results;
});

export function toProviderChoices(
  records: z.infer<typeof responseSchema>['results'],
): ProviderChoice[] {
  return records.map((provider) => ({
    id: provider.provider_id,
    name: provider.provider_name,
    logoUrl: tmdbImageUrl(provider.logo_path, 'w92'),
  }));
}
