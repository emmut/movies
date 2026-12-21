import { loadNetworkCatalog } from '@movies/api/network-catalog';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { discoveryFacets, NetworkCatalog } from '@movies/services/discovery-facets';
import { tmdbFixture } from '@movies/services/test-layers';
import { cachePublicRead } from '@server/public-cache';
import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vite-plus/test';

function facetsFixture(fetcher: TmdbFetch, loader = loadNetworkCatalog) {
  const networks = NetworkCatalog.layer(cachePublicRead(loader, 86_400_000, 1));
  return tmdbFixture(discoveryFacets.pipe(Effect.provide(networks)), fetcher);
}

describe('named discovery choices', () => {
  it('hydrates selected names, deduplicates matches and uses canonical company/keyword endpoints', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ id: 2, name: 'Studio' })
      .mockResolvedValueOnce({
        results: [
          { id: 2, name: 'Studio' },
          { id: 3, name: 'Studio Three' },
        ],
      })
      .mockResolvedValueOnce({ results: [{ id: 9, name: 'space travel' }] });
    const facets = facetsFixture(fetcher);
    expect(
      await Effect.runPromise(facets({ kind: 'company', ids: [2, 2], query: 'Studio' })),
    ).toEqual([
      { id: 2, name: 'Studio' },
      { id: 3, name: 'Studio Three' },
    ]);
    expect(fetcher).toHaveBeenCalledWith('/company/2');
    expect(fetcher).toHaveBeenCalledWith('/search/company', {
      searchParams: { query: 'Studio', page: 1 },
    });
    expect(await Effect.runPromise(facets({ kind: 'keyword', ids: [], query: 'space' }))).toEqual([
      { id: 9, name: 'space travel' },
    ]);
    expect(fetcher).toHaveBeenCalledWith('/search/keyword', {
      searchParams: { query: 'space', page: 1 },
    });
  });
  it('searches the cached daily network export, with exact names first', async () => {
    const loader = vi.fn().mockResolvedValue([
      { id: 1, name: 'HBO Family' },
      { id: 49, name: 'HBO' },
    ]);
    const fetcher = vi.fn();
    const facets = facetsFixture(fetcher, loader);
    expect(await Effect.runPromise(facets({ kind: 'network', ids: [], query: 'hbo' }))).toEqual([
      { id: 49, name: 'HBO' },
      { id: 1, name: 'HBO Family' },
    ]);
    await Effect.runPromise(facets({ kind: 'network', ids: [], query: 'Family' }));
    expect(loader).toHaveBeenCalledTimes(1);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('retries failed catalogues and keeps selected IDs removable when detail lookups fail', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
    const facets = facetsFixture(vi.fn().mockResolvedValue({ id: -1 }), loader);
    expect(await Effect.runPromise(facets({ kind: 'company', ids: [2], query: '' }))).toEqual([
      { id: 2, name: 'Company 2' },
    ]);
    await expect(
      Effect.runPromise(facets({ kind: 'network', ids: [], query: 'hbo' })),
    ).rejects.toThrow('offline');
    expect(await Effect.runPromise(facets({ kind: 'network', ids: [], query: 'hbo' }))).toEqual([]);
    expect(loader).toHaveBeenCalledTimes(2);
  });
  it('avoids searches for short input and propagates failed or malformed upstream results', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ results: [{ id: -1, name: 'Bad' }] });
    const facets = facetsFixture(fetcher);
    expect(await Effect.runPromise(facets({ kind: 'keyword', ids: [], query: 'a' }))).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
    await expect(
      Effect.runPromise(facets({ kind: 'company', ids: [], query: 'aa' })),
    ).rejects.toThrow('offline');
    await expect(
      Effect.runPromise(facets({ kind: 'keyword', ids: [], query: 'aa' })),
    ).rejects.toThrow();
  });
});
