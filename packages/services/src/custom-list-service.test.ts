import { CustomLists } from '@movies/api/effect-services';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { CustomListNotFoundError, CustomListConflictError } from '@movies/db/custom-lists';
import { customListsLayer } from '@movies/services/custom-list-service';
import { Database } from '@movies/services/database';
import { testLogger, tmdbFixture } from '@movies/services/test-layers';
import { TmdbTitleSource } from '@movies/services/title-source';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Effect, Layer } from 'effect';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

function customListsFixture(db: NodePgDatabase | undefined, fetcher: TmdbFetch) {
  return tmdbFixture(
    CustomLists.pipe(
      Effect.provide(
        customListsLayer.pipe(
          Layer.provide([Layer.succeed(Database, { db }), TmdbTitleSource.layer]),
        ),
      ),
    ),
    fetcher,
  );
}

const store = vi.hoisted(() => ({
  index: vi.fn(),
  pageRows: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  add: vi.fn(),
  remove: vi.fn(),
  status: vi.fn(),
  move: vi.fn(),
}));
const order = vi.hoisted(() => ({ move: vi.fn() }));
const sync = vi.hoisted(() => vi.fn());
vi.mock('@movies/db/custom-lists', async (original) => ({
  ...(await original<typeof import('@movies/db/custom-lists')>()),
  createCustomListStore: () => store,
}));
vi.mock('@movies/db/list-item-order', async (original) => ({
  ...(await original<typeof import('@movies/db/list-item-order')>()),
  createListItemOrderingStore: () => order,
}));
vi.mock('@movies/db/title-sync', () => ({ syncTitle: sync }));
const id = '00000000-0000-4000-8000-000000000001';
const dated = {
  id,
  name: 'Favorites',
  description: '',
  emoji: '🎬',
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-02'),
  itemCount: 3,
};
const rows = [
  { id, resourceId: 1, resourceType: 'movie' },
  { id: '00000000-0000-4000-8000-000000000002', resourceId: 2, resourceType: 'person' },
  { id: '00000000-0000-4000-8000-000000000003', resourceId: 3, resourceType: 'tv' },
];
const input = { listId: id, page: 1, providerIds: [], region: 'NO' as const };
function setup() {
  const fetcher = vi.fn().mockImplementation(async (path: string) => {
    const key = Number(path.split('/').at(-1));
    if (path.startsWith('/person')) {
      return { id: key, name: 'Person', profile_path: null };
    }
    return {
      id: key,
      title: 'Movie',
      name: 'Show',
      poster_path: null,
      backdrop_path: null,
      vote_average: 8,
    };
  });
  return { fetcher, service: customListsFixture({} as never, fetcher) };
}
beforeEach(() => {
  vi.resetAllMocks();
  store.add.mockResolvedValue(undefined);
  store.update.mockResolvedValue(undefined);
  store.remove.mockResolvedValue(undefined);
  store.delete.mockResolvedValue(undefined);
  store.move.mockResolvedValue(undefined);
  order.move.mockResolvedValue(undefined);
  store.pageRows.mockResolvedValue({
    ...dated,
    items: rows,
    totalItems: 3,
    totalPages: 1,
    currentPage: 1,
    itemsPerPage: 20,
  });
  store.index.mockResolvedValue({
    lists: [dated],
    totalItems: 1,
    totalPages: 1,
    currentPage: 1,
    itemsPerPage: 24,
  });
  store.status.mockResolvedValue([{ ...dated, hasItem: true }]);
});
describe('custom list host service', () => {
  it('preserves mixed manual ordering and serializes dates for RPC', async () => {
    const { service } = setup();
    const page = await Effect.runPromise(service.details('owner', input));
    expect(page.items.map((item) => item.type)).toEqual(['movie', 'person', 'tv']);
    expect(page.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(page.unavailableItems).toBe(0);
    expect(store.pageRows).toHaveBeenCalledWith('owner', id, 1, null);
    expect((await Effect.runPromise(service.index('owner', { page: 1 }))).lists[0].updatedAt).toBe(
      '2026-01-02T00:00:00.000Z',
    );
    expect(
      (
        await Effect.runPromise(service.status('owner', { resourceId: 2, resourceType: 'person' }))
      )[0].hasItem,
    ).toBe(true);
  });
  it('reports missing or mismatched upstream entries without changing stored counts', async () => {
    const { service, fetcher } = setup();
    fetcher.mockImplementation(async () => ({
      id: 999,
      poster_path: null,
      backdrop_path: null,
      vote_average: 8,
    }));
    const page = await Effect.runPromise(service.details('owner', input));
    expect(page).toMatchObject({ items: [], unavailableItems: 3, totalItems: 3, itemCount: 3 });
  });
  it('authorizes before hydration or provider work and maps missing lists to NOT_FOUND', async () => {
    const { service, fetcher } = setup();
    store.pageRows.mockRejectedValue(new CustomListNotFoundError());
    await expect(
      Effect.runPromise(service.details('foreign', { ...input, providerIds: [8] })),
    ).rejects.toMatchObject({
      _tag: 'NotFound',
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('passes the provider/region filter to the canonical store', async () => {
    const { service } = setup();
    await Effect.runPromise(service.details('owner', { ...input, providerIds: [8] }));
    expect(store.pageRows).toHaveBeenCalledWith('owner', id, 1, { providerIds: [8], region: 'NO' });
  });
  it('keeps a committed title add successful when optional cache write-through fails', async () => {
    const { service } = setup();
    const report = vi.fn();
    sync.mockRejectedValue(new Error('TMDB unavailable'));
    expect(
      await Effect.runPromise(
        service
          .add('owner', { listId: id, resourceId: 1, resourceType: 'movie' })
          .pipe(Effect.provide(testLogger(report))),
      ),
    ).toEqual({ success: true });
    expect(store.add).toHaveBeenCalledWith('owner', id, 1, 'movie');
    expect(report).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        message: 'Could not sync custom-list title',
        annotations: expect.objectContaining({ resourceType: 'movie', resourceId: 1 }),
      }),
    );
  });
  it('never attempts title-cache sync for a person and maps duplicate adds to CONFLICT', async () => {
    const { service } = setup();
    await Effect.runPromise(
      service.add('owner', { listId: id, resourceId: 2, resourceType: 'person' }),
    );
    expect(sync).not.toHaveBeenCalled();
    store.add.mockRejectedValue(new CustomListConflictError());
    await expect(
      Effect.runPromise(service.add('owner', { listId: id, resourceId: 1, resourceType: 'movie' })),
    ).rejects.toMatchObject({ _tag: 'Conflict' });
    expect(sync).not.toHaveBeenCalled();
  });
  it('scopes item ordering to custom lists so a system item ID cannot be reused', async () => {
    const { service } = setup();
    await Effect.runPromise(service.moveItem('owner', { itemId: id, position: 8 }));
    expect(order.move).toHaveBeenCalledWith('owner', {
      itemId: id,
      position: 8,
      listType: 'custom',
    });
    await Effect.runPromise(
      service.update('owner', { listId: id, name: 'New', description: 'Text', emoji: '⭐' }),
    );
    expect(store.update).toHaveBeenCalledWith('owner', id, 'New', 'Text', '⭐');
    await Effect.runPromise(
      service.remove('owner', { listId: id, resourceId: 1, resourceType: 'tv' }),
    );
    expect(store.remove).toHaveBeenCalledWith('owner', id, 1, 'tv');
    await Effect.runPromise(service.delete('owner', { listId: id }));
    expect(store.delete).toHaveBeenCalledWith('owner', id);
    await Effect.runPromise(service.move('owner', { listId: id, position: 3 }));
    expect(store.move).toHaveBeenCalledWith('owner', id, 3);
  });
  it('does not present an unavailable database as an empty list', async () => {
    const { fetcher } = setup();
    const service = customListsFixture(undefined, fetcher);
    await expect(Effect.runPromise(service.index('owner', { page: 1 }))).rejects.toThrow(
      'DATABASE_URL',
    );
  });
});
