import {
  Catalog,
  CustomLists,
  Discovery,
  Home,
  Person,
  Preferences,
  Search,
  SystemLists,
} from '@movies/api/effect-services';
import type { AppRouterClient } from '@movies/api/router';
import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import { createApp } from '@server/app';
import { Layer, ManagedRuntime } from 'effect';
import { vi } from 'vite-plus/test';

type AppServices = {
  customLists: CustomLists['Service'];
  systemLists: SystemLists['Service'];
  preferences: Preferences['Service'];
  person: Person['Service'];
  search: Search['Service'];
  home: Home['Service'];
  catalog: Catalog['Service'];
  discovery: Discovery['Service'];
};

/** Every host service as an inert mock; tests replace the ones they exercise. */
export function mockServices(overrides: Partial<AppServices> = {}): AppServices {
  return {
    customLists: {
      index: vi.fn(),
      details: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      add: vi.fn(),
      remove: vi.fn(),
      status: vi.fn(),
      move: vi.fn(),
      moveItem: vi.fn(),
    },
    systemLists: {
      options: vi.fn(),
      page: vi.fn(),
      memberships: vi.fn(),
      toggle: vi.fn(),
      move: vi.fn(),
    },
    preferences: {
      region: vi.fn(),
      setRegion: vi.fn(),
      providers: vi.fn(),
      setProviders: vi.fn(),
      providerOptions: vi.fn(),
    },
    person: {
      profile: vi.fn(),
      movieCredits: vi.fn(),
      tvCredits: vi.fn(),
      details: vi.fn(),
      credits: vi.fn(),
    },
    search: { list: vi.fn(), suggestions: vi.fn() },
    discovery: {
      genres: vi.fn(),
      providerCatalog: vi.fn(),
      list: vi.fn(),
      options: vi.fn(),
      facets: vi.fn(),
    },
    home: { list: vi.fn(), trending: vi.fn() },
    catalog: {
      movieDetails: vi.fn(),
      tvDetails: vi.fn(),
      movieCredits: vi.fn(),
      tvCredits: vi.fn(),
      aggregateCredits: vi.fn(),
      availability: vi.fn(),
      externalIds: vi.fn(),
      certification: vi.fn(),
      rating: vi.fn(),
      watchLinks: vi.fn(),
      extras: vi.fn(),
      season: vi.fn(),
      collection: vi.fn(),
      keyword: vi.fn(),
      imdb: vi.fn(),
      resolveImdb: vi.fn(),
      reviews: vi.fn(),
      credits: vi.fn(),
      details: vi.fn(),
      trailer: vi.fn(),
      providers: vi.fn(),
      related: vi.fn(),
    },
    ...overrides,
  };
}

export function mockRuntime(services: AppServices) {
  return ManagedRuntime.make(
    Layer.mergeAll(
      Layer.succeed(CustomLists, services.customLists),
      Layer.succeed(SystemLists, services.systemLists),
      Layer.succeed(Preferences, services.preferences),
      Layer.succeed(Person, services.person),
      Layer.succeed(Search, services.search),
      Layer.succeed(Home, services.home),
      Layer.succeed(Catalog, services.catalog),
      Layer.succeed(Discovery, services.discovery),
    ),
  );
}

export function createTestApp(services: AppServices, options?: Parameters<typeof createApp>[1]) {
  return createApp(mockRuntime(services), options);
}

/** A typed oRPC client that sends requests straight into the Hono app. */
export function createTestClient(
  app: ReturnType<typeof createApp>,
  headers?: Record<string, string>,
): AppRouterClient {
  return createORPCClient(
    new RPCLink({
      url: 'http://localhost/rpc',
      headers,
      fetch: async (request, init) => app.request(request, init),
    }),
  );
}
