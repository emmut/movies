import 'server-only';
import { fromPromise } from '@movies/api/effect-errors';
import type { CatalogService } from '@movies/api/router';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { buildWikidataWatchLinks } from '@movies/api/wikidata-watch-links';
import { Effect } from 'effect';
import { z } from 'zod';

import { createTmdbReader } from './tmdb-reader';

const externalIds = z.object({
  wikidata_id: z
    .string()
    .regex(/^Q[1-9]\d*$/)
    .nullable(),
});
const responseSchema = z.object({
  entities: z.record(z.string(), z.object({ claims: z.record(z.string(), z.unknown()) })),
});

export type WikidataClaimsReader = (itemId: string) => Promise<Record<string, unknown>>;

/** The host may cache successful JSON claims; failures always remain retryable. */
export async function readWikidataClaims(itemId: string, fetchEntity: typeof fetch = fetch) {
  externalIds.shape.wikidata_id.unwrap().parse(itemId);
  const url = new URL('https://www.wikidata.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'wbgetentities',
    ids: itemId,
    props: 'claims',
    format: 'json',
    maxlag: '5',
  }).toString();
  const response = await fetchEntity(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Movies/1.0 (https://github.com/emmut/movies; streaming title identifiers)',
    },
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) {
    throw new Error(`Wikidata request failed (${response.status})`);
  }
  const data = responseSchema.parse(await response.json());
  return data.entities[itemId].claims;
}

export function createWatchLinksService(
  fetchTmdb: TmdbFetch,
  fetchEntity: typeof fetch = fetch,
  readClaims: WikidataClaimsReader = (itemId) => readWikidataClaims(itemId, fetchEntity),
): Pick<CatalogService, 'watchLinks'> {
  const tmdb = createTmdbReader(fetchTmdb);
  return {
    // Optional enhancement: a failure must never hide regional availability.
    watchLinks: Effect.fn('Catalog.watchLinks')(
      function* ({ id, type }) {
        const { wikidata_id: itemId } = yield* tmdb.read(
          externalIds,
          `/${type}/${id}/external_ids`,
        );
        if (!itemId) {
          return [];
        }
        const claims = yield* fromPromise(() => readClaims(itemId));
        return buildWikidataWatchLinks(claims, type);
      },
      Effect.orElseSucceed(() => []),
    ),
  };
}
