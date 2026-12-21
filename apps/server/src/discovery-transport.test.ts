import { createApp } from '@server/app';
import { createTestClient, mockServices } from '@server/test-services';
import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vite-plus/test';

function setup() {
  const discovery = {
    ...mockServices().discovery,
    list: vi.fn().mockReturnValue(Effect.succeed({ items: [], totalPages: 0, totalResults: 0 })),
    options: vi.fn().mockReturnValue(Effect.succeed({ genres: [], providers: [], countries: [] })),
    facets: vi.fn().mockReturnValue(Effect.succeed([{ id: 49, name: 'HBO' }])),
  };
  const app = createApp(mockServices({ discovery }));
  const client = createTestClient(app);
  return { app, client, discovery };
}
describe('discovery RPC transport', () => {
  it.each(['ZZ', 'us'])(
    'rejects unsupported origin country %s before the service runs',
    async (country) => {
      const { app, discovery } = setup();
      const response = await app.request('/rpc/discovery/list', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ json: { originCountries: [country] } }),
      });
      expect(response.status).toBe(400);
      expect(discovery.list).not.toHaveBeenCalled();
    },
  );
  it('roundtrips native list/options calls with canonical defaults', async () => {
    const { client, discovery } = setup();
    expect(await client.discovery.list({})).toEqual({ items: [], totalPages: 0, totalResults: 0 });
    expect(discovery.list).toHaveBeenCalledWith({
      type: 'movie',
      region: 'SE',
      page: 1,
      genreIds: [],
      keywordIds: [],
      companyIds: [],
      networkIds: [],
      providerIds: [],
      originCountries: [],
      sortBy: 'popularity.desc',
    });
    expect(await client.discovery.options({ type: 'tv', region: 'US' })).toEqual({
      genres: [],
      providers: [],
      countries: [],
    });
    expect(discovery.options).toHaveBeenCalledWith({ type: 'tv', region: 'US' });
  });
  it('rejects invalid filters at the transport boundary before the service runs', async () => {
    const { app, discovery } = setup();
    const response = await app.request('/rpc/discovery/list', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ json: { type: 'tv', sortBy: 'revenue.desc', page: 501 } }),
    });
    expect(response.status).toBe(400);
    expect(discovery.list).not.toHaveBeenCalled();
  });
  it('rejects invalid downstream data instead of emitting broken navigation cards', async () => {
    const { client, discovery } = setup();
    discovery.list.mockReturnValueOnce(
      Effect.succeed({ items: [{ id: -1 }], totalPages: 1, totalResults: 1 }),
    );
    await expect(client.discovery.list({})).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
    });
  });
});

it('validates named-filter searches and IDs before calling the host', async () => {
  const { client, discovery } = setup();
  expect(await client.discovery.facets({ kind: 'network', query: ' HBO ', ids: [49] })).toEqual([
    { id: 49, name: 'HBO' },
  ]);
  expect(discovery.facets).toHaveBeenCalledWith({ kind: 'network', query: 'HBO', ids: [49] });
  await expect(client.discovery.facets({ kind: 'network', ids: [-1] })).rejects.toMatchObject({
    code: 'BAD_REQUEST',
  });
  await expect(
    client.discovery.facets({ kind: 'company', query: 'x'.repeat(101) }),
  ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  expect(discovery.facets).toHaveBeenCalledTimes(1);
});
