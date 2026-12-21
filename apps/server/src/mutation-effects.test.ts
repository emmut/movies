import { OperationError } from '@movies/api/effect-errors';
import { createApiRuntime } from '@movies/api/effect-services';
import { appRouter, type AppRouterClient } from '@movies/api/router';
import { createRouterClient } from '@orpc/server';
import { mockServices } from '@server/test-services';
import { Deferred, Effect } from 'effect';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const listId = '00000000-0000-4000-8000-000000000001';
const itemId = '00000000-0000-4000-8000-000000000002';
const resource = { resourceType: 'movie' as const, resourceId: 42 };
const customList = { domain: 'customLists', listId };
const services = mockServices();
const onMutation = vi.fn(() => Effect.void);
const user = {
  id: 'owner',
  name: 'Owner',
  email: 'owner@example.com',
  image: null,
  isAnonymous: false,
};
const client = createRouterClient(appRouter, {
  context: { runtime: createApiRuntime(services), session: Effect.succeed(user), onMutation },
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(services.customLists.create).mockReturnValue(Effect.succeed({ success: true, listId }));
  for (const name of ['update', 'delete', 'add', 'remove', 'move', 'moveItem'] as const) {
    vi.mocked(services.customLists[name]).mockReturnValue(Effect.succeed({ success: true }));
  }
  vi.mocked(services.systemLists.toggle).mockReturnValue(Effect.succeed({ action: 'added' }));
  vi.mocked(services.systemLists.move).mockReturnValue(Effect.succeed({ success: true }));
  vi.mocked(services.preferences.setRegion).mockReturnValue(Effect.succeed({ region: 'SE' }));
  vi.mocked(services.preferences.setProviders).mockReturnValue(
    Effect.succeed({ providerIds: [8] }),
  );
  vi.mocked(services.preferences.region).mockReturnValue(Effect.succeed({ region: 'SE' }));
});

const writes = [
  {
    name: 'create list',
    call: (api: AppRouterClient) => api.customLists.create({ name: 'Favorites' }),
    event: { domain: 'customLists' },
  },
  {
    name: 'edit list',
    call: (api: AppRouterClient) => api.customLists.update({ listId, name: 'Edited' }),
    event: customList,
  },
  {
    name: 'delete list',
    call: (api: AppRouterClient) => api.customLists.delete({ listId }),
    event: customList,
  },
  {
    name: 'add item',
    call: (api: AppRouterClient) => api.customLists.add({ listId, ...resource }),
    event: { ...customList, resource },
  },
  {
    name: 'remove item',
    call: (api: AppRouterClient) => api.customLists.remove({ listId, ...resource }),
    event: { ...customList, resource },
  },
  {
    name: 'move list',
    call: (api: AppRouterClient) => api.customLists.move({ listId, position: 0 }),
    event: customList,
  },
  {
    name: 'move item',
    call: (api: AppRouterClient) => api.customLists.moveItem({ itemId, position: 0 }),
    event: { domain: 'customLists' },
  },
  {
    name: 'toggle system list',
    call: (api: AppRouterClient) => api.systemLists.toggle({ listType: 'watchlist', ...resource }),
    event: { domain: 'systemLists', listType: 'watchlist', resource },
  },
  {
    name: 'reorder system list',
    call: (api: AppRouterClient) =>
      api.systemLists.move({ listType: 'watched', resourceType: 'movie', itemId, position: 0 }),
    event: { domain: 'systemLists', listType: 'watched' },
  },
  {
    name: 'set region',
    call: (api: AppRouterClient) => api.preferences.setRegion({ region: 'SE' }),
    event: { domain: 'preferences' },
  },
  {
    name: 'set providers',
    call: (api: AppRouterClient) => api.preferences.setProviders({ providerIds: [8] }),
    event: { domain: 'preferences' },
  },
];

describe('typed mutation effects', () => {
  it.each(writes)(
    'emits the verified account and affected resources after $name',
    async ({ call, event }) => {
      await call(client);
      expect(onMutation).toHaveBeenCalledExactlyOnceWith({ ...event, userId: 'owner' });
    },
  );
  it('does not invalidate for reads', async () => {
    await client.preferences.region();
    expect(onMutation).not.toHaveBeenCalled();
  });
  it('does not invalidate when the service rejects the write', async () => {
    vi.mocked(services.customLists.create).mockReturnValueOnce(
      Effect.fail(new OperationError({ cause: new Error('Database unavailable') })),
    );
    await expect(client.customLists.create({ name: 'Favorites' })).rejects.toThrow();
    expect(onMutation).not.toHaveBeenCalled();
  });
});

it('finishes a write and invalidates after the request is aborted', async () => {
  const started = Effect.runSync(Deferred.make<void>());
  const write = Effect.runSync(Deferred.make<void>());
  const abort = new AbortController();
  vi.mocked(services.customLists.create).mockReturnValueOnce(
    Effect.gen(function* () {
      yield* Deferred.succeed(started, undefined);
      yield* Deferred.await(write);
      return { success: true, listId };
    }),
  );

  const request = client.customLists.create({ name: 'Favorites' }, { signal: abort.signal });
  await Effect.runPromise(Deferred.await(started));
  abort.abort();
  Effect.runSync(Deferred.succeed(write, undefined));

  await expect(request).resolves.toEqual({ success: true, listId });
  expect(onMutation).toHaveBeenCalledExactlyOnceWith({ domain: 'customLists', userId: 'owner' });
});

it('interrupts a pending read when its request is aborted', async () => {
  const started = Effect.runSync(Deferred.make<void>());
  const interrupted = vi.fn();
  const abort = new AbortController();
  vi.mocked(services.preferences.region).mockReturnValueOnce(
    Deferred.succeed(started, undefined).pipe(
      Effect.andThen(Effect.never),
      Effect.onInterrupt(() => Effect.sync(interrupted)),
    ),
  );

  const request = client.preferences.region(undefined, { signal: abort.signal });
  await Effect.runPromise(Deferred.await(started));
  abort.abort();

  await expect(request).rejects.toThrow();
  expect(interrupted).toHaveBeenCalledOnce();
});
