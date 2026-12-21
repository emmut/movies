import 'server-only';
import { discoveryChoice, type DiscoveryFacetInput } from '@movies/api/discover';
import { fromPromise } from '@movies/api/effect-errors';
import { loadNetworkCatalog, searchNetworkCatalog } from '@movies/api/network-catalog';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { Effect } from 'effect';
import { z } from 'zod';

import { createTmdbReader } from './tmdb-reader';

type DiscoveryChoice = z.infer<typeof discoveryChoice>;

const NETWORK_CATALOG_TTL_MS = 24 * 60 * 60 * 1000;
const SEARCH_MATCH_LIMIT = 20;
const choicesPageSchema = z.object({ results: z.array(discoveryChoice) });

function placeholderChoice(kind: DiscoveryFacetInput['kind'], id: number): DiscoveryChoice {
  return { id, name: `${kind[0].toUpperCase()}${kind.slice(1)} ${id}` };
}

/** A failed refresh is retried on the next search rather than cached as an empty catalogue. */
export function createDiscoveryFacetService(
  fetchTmdb: TmdbFetch,
  loadNetworks = loadNetworkCatalog,
) {
  const tmdb = createTmdbReader(fetchTmdb);
  let catalog: Promise<DiscoveryChoice[]> | undefined;
  let expires = 0;

  async function networks(): Promise<DiscoveryChoice[]> {
    if (!catalog || Date.now() >= expires) {
      expires = Date.now() + NETWORK_CATALOG_TTL_MS;
      const pending = loadNetworks();
      catalog = pending;
      void pending.catch(() => {
        if (catalog === pending) {
          catalog = undefined;
        }
      });
    }
    return catalog;
  }

  /** Selected ids stay visible even when TMDB cannot describe them. */
  function selectedChoice(kind: DiscoveryFacetInput['kind'], id: number) {
    return tmdb.read(discoveryChoice, `/${kind}/${id}`).pipe(
      Effect.map((item) => (item.id === id ? item : placeholderChoice(kind, id))),
      Effect.orElseSucceed(() => placeholderChoice(kind, id)),
    );
  }

  const searchMatches = Effect.fnUntraced(function* (
    kind: DiscoveryFacetInput['kind'],
    query: string,
  ) {
    if (kind === 'network') {
      const items = yield* fromPromise(networks);
      return searchNetworkCatalog(items, query);
    }
    const response = yield* tmdb.read(choicesPageSchema, `/search/${kind}`, {
      searchParams: { query, page: 1 },
    });
    return response.results.slice(0, SEARCH_MATCH_LIMIT);
  });

  return Effect.fn('Discovery.facets')(function* ({ kind, query, ids }: DiscoveryFacetInput) {
    const selectedIds = [...new Set(ids)];
    const selected = yield* Effect.forEach(selectedIds, (id) => selectedChoice(kind, id), {
      concurrency: 'unbounded',
    });
    if (query.length < 2) {
      return selected;
    }
    const matches = yield* searchMatches(kind, query);
    return [...selected, ...matches.filter((item) => !selectedIds.includes(item.id))];
  });
}
