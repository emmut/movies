import { createApp } from '@server/app';
import { createTestClient, mockServices } from '@server/test-services';
import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vite-plus/test';

function setup() {
  const search = {
    list: vi.fn().mockReturnValue(Effect.succeed({ items: [], totalPages: 0 })),
    suggestions: vi.fn().mockReturnValue(Effect.succeed({ items: [], totalPages: 0 })),
  };
  const person = {
    ...mockServices().person,
    details: vi.fn(),
    credits: vi.fn().mockReturnValue(Effect.succeed([])),
  };
  const app = createApp(mockServices({ search, person }));
  const client = createTestClient(app);
  return { search, person, app, client };
}
describe('search and person RPC contracts', () => {
  it('normalizes query defaults and roundtrips supported person credits', async () => {
    const { client, search, person } = setup();
    expect(await client.search.list({ query: ' Alien ' })).toEqual({ items: [], totalPages: 0 });
    expect(search.list).toHaveBeenCalledWith({ query: 'Alien', type: 'all', page: 1 });
    expect(await client.search.suggestions({ query: ' Alien ' })).toEqual({
      items: [],
      totalPages: 0,
    });
    expect(search.suggestions).toHaveBeenCalledWith({ query: 'Alien' });
    expect(await client.person.credits({ id: 7, type: 'tv' })).toEqual([]);
    expect(person.credits).toHaveBeenCalledWith({ id: 7, type: 'tv' });
  });
  it.each([
    ['search/list', { query: '' }],
    ['search/suggestions', { query: ' ' }],
    ['search/suggestions', { query: 'a'.repeat(501) }],
    ['search/list', { query: 'Alien', page: 501 }],
    ['search/list', { query: 'Alien', type: 'unsupported' }],
    ['person/details', { id: -1 }],
    ['person/credits', { id: 7, type: 'person' }],
  ])('rejects invalid %s input before accessing upstream', async (path, input) => {
    const { app, search, person } = setup();
    const response = await app.request('/rpc/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ json: input }),
    });
    expect(response.status).toBe(400);
    expect(search.list).not.toHaveBeenCalled();
    expect(search.suggestions).not.toHaveBeenCalled();
    expect(person.details).not.toHaveBeenCalled();
    expect(person.credits).not.toHaveBeenCalled();
  });
  it('rejects invalid result identities at the output boundary', async () => {
    const { client, search } = setup();
    search.list.mockReturnValueOnce(
      Effect.succeed({ items: [{ id: -1, type: 'person' }], totalPages: 1 }),
    );
    await expect(client.search.list({ query: 'test' })).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
    });
  });
});
