import 'server-only';
import { Context, Layer, ManagedRuntime } from 'effect';

import type { AppServices } from './router';

export class CustomLists extends Context.Service<CustomLists, AppServices['customLists']>()(
  '@movies/api/CustomLists',
) {}
export class SystemLists extends Context.Service<SystemLists, AppServices['systemLists']>()(
  '@movies/api/SystemLists',
) {}
export class Preferences extends Context.Service<Preferences, AppServices['preferences']>()(
  '@movies/api/Preferences',
) {}
export class Person extends Context.Service<Person, AppServices['person']>()(
  '@movies/api/Person',
) {}
export class Search extends Context.Service<Search, AppServices['search']>()(
  '@movies/api/Search',
) {}
export class Home extends Context.Service<Home, AppServices['home']>()('@movies/api/Home') {}
export class Catalog extends Context.Service<Catalog, AppServices['catalog']>()(
  '@movies/api/Catalog',
) {}
export class Discovery extends Context.Service<Discovery, AppServices['discovery']>()(
  '@movies/api/Discovery',
) {}

export function createApiRuntime(services: AppServices) {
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

export type ApiRuntime = ReturnType<typeof createApiRuntime>;
export type ApiServices = ManagedRuntime.ManagedRuntime.Services<ApiRuntime>;
