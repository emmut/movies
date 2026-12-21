import 'server-only';
import { discoveryChoice, type DiscoveryFacetInput } from '@movies/api/discover';
import { fromPromise, type OperationError } from '@movies/api/effect-errors';
import { loadNetworkCatalog, searchNetworkCatalog } from '@movies/api/network-catalog';
import { Context, Effect, Layer } from 'effect';
import { z } from 'zod';

import { Tmdb } from './tmdb-reader';

type DiscoveryChoice = z.infer<typeof discoveryChoice>;

const SEARCH_MATCH_LIMIT = 20;
const choicesPageSchema = z.object({ results: z.array(discoveryChoice) });

function placeholderChoice(kind: DiscoveryFacetInput['kind'], id: number): DiscoveryChoice {
  return { id, name: `${kind[0].toUpperCase()}${kind.slice(1)} ${id}` };
}

type NetworkList = Awaited<ReturnType<typeof loadNetworkCatalog>>;

export class NetworkCatalog extends Context.Service<
  NetworkCatalog,
  {
    readonly read: Effect.Effect<NetworkList, OperationError>;
  }
>()('@movies/services/NetworkCatalog') {
  static layer(loadCatalog: () => Promise<NetworkList>) {
    return Layer.succeed(NetworkCatalog, { read: fromPromise(loadCatalog) });
  }
}

export const discoveryFacets = Effect.gen(function* () {
  const tmdb = yield* Tmdb;
  const networks = yield* NetworkCatalog;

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
      const items = yield* networks.read;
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
});
