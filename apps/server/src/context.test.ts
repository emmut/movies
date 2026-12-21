import { createApiRuntime } from '@movies/api/effect-services';
import { createContext } from '@server/context';
import { mockAuth } from '@server/test-auth';
import { mockServices } from '@server/test-services';
import { Effect } from 'effect';
import { expect, it, vi } from 'vite-plus/test';

it('exposes only public user fields from the inferred Better Auth session', async () => {
  const user = {
    id: 'owner',
    name: 'Owner',
    email: 'owner@example.com',
    image: null,
    isAnonymous: true,
  };
  const auth = mockAuth(user);
  const headers = new Headers({ cookie: 'test-session' });
  const context = createContext(createApiRuntime(mockServices()), headers, auth);
  expect(auth.api.getSession).not.toHaveBeenCalled();
  expect(await Effect.runPromise(context.session)).toEqual(user);
  expect(auth.api.getSession).toHaveBeenCalledWith({
    headers,
    query: { disableCookieCache: true },
  });
});

it('distinguishes absent sessions, disabled auth and database failures', async () => {
  const runtime = createApiRuntime(mockServices());
  expect(await Effect.runPromise(createContext(runtime, new Headers()).session)).toBeNull();
  const auth = mockAuth();
  const context = createContext(runtime, new Headers(), auth);
  expect(await Effect.runPromise(context.session)).toBeNull();
  vi.mocked(auth.api.getSession).mockRejectedValue(new Error('database unavailable'));
  await expect(Effect.runPromise(context.session)).rejects.toThrow('database unavailable');
});
