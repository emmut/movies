import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { Database } from '@movies/services/database';
import { NetworkCatalog } from '@movies/services/discovery-facets';
import { productServices } from '@movies/services/product-services';
import { Tmdb } from '@movies/services/tmdb-reader';
import { Wikidata } from '@movies/services/watch-links-service';
import { createApp } from '@server/app';
import { mockAuth } from '@server/test-auth';
import { createTestClient } from '@server/test-services';
import { Layer, ManagedRuntime } from 'effect';
import { expect, it, vi } from 'vite-plus/test';

it('serves every domain through the live layers in catalog-only mode', async () => {
  const fetcher = vi.fn(async (path: string) => {
    switch (path) {
      case '/genre/movie/list':
        return { genres: [{ id: 18, name: 'Drama' }] };
      case '/person/42':
        return { id: 42, name: 'A Person' };
      case '/search/multi':
        return { results: [], total_pages: 0, total_results: 0 };
      case '/tv/popular':
      case '/watch/providers/movie':
        return { results: [] };
      default:
        throw new Error('Unexpected upstream path: ' + path);
    }
  });
  const auth = mockAuth({
    id: 'owner',
    name: 'Owner',
    email: 'owner@example.test',
    image: null,
    isAnonymous: false,
  });
  const runtime = ManagedRuntime.make(
    productServices.pipe(
      Layer.provide([
        Database.layer(),
        Tmdb.layer(fetcher as TmdbFetch),
        NetworkCatalog.layer(async () => []),
        Wikidata.layer(async () => ({})),
      ]),
    ),
  );
  try {
    const client = createTestClient(createApp(runtime, { auth }));
    expect(await client.home.list({ category: 'popular-tv' })).toEqual([]);
    expect(await client.discovery.genres({ type: 'movie' })).toEqual([{ id: 18, name: 'Drama' }]);
    expect(await client.person.profile({ id: 42 })).toMatchObject({ id: 42, name: 'A Person' });
    expect(await client.catalog.rating({ imdbId: 'tt0816692' })).toBeNull();
    expect(await client.search.suggestions({ query: 'alien' })).toEqual({
      items: [],
      totalPages: 0,
    });
    expect(auth.api.getSession).not.toHaveBeenCalled();

    expect(await client.preferences.providerOptions({ region: 'US' })).toEqual([]);
    await expect(client.customLists.index({ page: 1 })).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
    });
    await expect(
      client.systemLists.memberships({ resourceId: 42, resourceType: 'movie' }),
    ).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
  } finally {
    await runtime.dispose();
  }
});
