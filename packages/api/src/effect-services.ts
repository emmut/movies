import 'server-only';
import { Context, type ManagedRuntime } from 'effect';
import type { Effect } from 'effect';
import type { z } from 'zod';

import type { CatalogDetail, CatalogDetailInput } from './catalog';
import type {
  CatalogTitleInput,
  CatalogCredits,
  CatalogRelatedInput,
  ProviderGroups,
  Trailer,
} from './catalog-support';
import type { CustomListService } from './custom-lists';
import type {
  DiscoveryChoice,
  DiscoveryFacetInput,
  DiscoveryInput,
  DiscoveryOptions,
  DiscoveryOptionsInput,
  DiscoveryPage,
} from './discover';
import type { ApiFailure } from './effect-errors';
import type { homeListInput, trendingInput, MediaCard } from './home';
import type { ImdbTitle, CatalogImdb, ImdbRating } from './imdb';
import type {
  CatalogMetadataService,
  PersonMetadataService,
  certificationSchema,
  ratingInput,
  genreRecordsSchema,
  providerRecordSchema,
} from './metadata';
import type { PdpService } from './pdp';
import type { PersonInput, PersonDetail, PersonCredit, PersonCreditsInput } from './person';
import type { RegionPreference, ProviderPreference, ProviderChoice } from './preferences';
import type { ReviewsInput, ReviewsPage } from './reviews';
import type { SearchInput, SearchPage } from './search';
import type {
  SystemListPageInput,
  SystemListPage,
  SystemListResourceInput,
  SystemListMembership,
  SystemListToggleInput,
  SystemListToggle,
  SystemListMoveInput,
  SystemListMoveResult,
} from './system-lists';
import type { DirectWatchLink } from './tmdb-types/watch-provider';

export type HomeService = {
  list(input: z.infer<typeof homeListInput>): Effect.Effect<MediaCard[], ApiFailure>;
  trending(input: z.infer<typeof trendingInput>): Effect.Effect<MediaCard[], ApiFailure>;
};
export type CatalogService = PdpService &
  CatalogMetadataService & {
    resolveImdb(input: { imdbId: string }): Effect.Effect<ImdbTitle | null, ApiFailure>;
    certification(
      input: CatalogDetailInput,
    ): Effect.Effect<z.infer<typeof certificationSchema>, ApiFailure>;
    rating(input: z.infer<typeof ratingInput>): Effect.Effect<ImdbRating | null, ApiFailure>;
    watchLinks(input: CatalogTitleInput): Effect.Effect<DirectWatchLink[], ApiFailure>;
    imdb(input: CatalogTitleInput): Effect.Effect<CatalogImdb, ApiFailure>;
    reviews(input: ReviewsInput): Effect.Effect<ReviewsPage, ApiFailure>;
    credits(input: CatalogTitleInput): Effect.Effect<CatalogCredits, ApiFailure>;
    details(input: CatalogDetailInput): Effect.Effect<CatalogDetail, ApiFailure>;
    trailer(input: CatalogTitleInput): Effect.Effect<Trailer, ApiFailure>;
    providers(input: CatalogDetailInput): Effect.Effect<ProviderGroups, ApiFailure>;
    related(input: CatalogRelatedInput): Effect.Effect<MediaCard[], ApiFailure>;
  };
export type DiscoveryService = {
  genres(input: {
    type: 'movie' | 'tv';
  }): Effect.Effect<z.infer<typeof genreRecordsSchema>, ApiFailure>;
  providerCatalog(
    input: DiscoveryOptionsInput,
  ): Effect.Effect<z.infer<typeof providerRecordSchema>[], ApiFailure>;
  facets(input: DiscoveryFacetInput): Effect.Effect<DiscoveryChoice[], ApiFailure>;
  list(input: DiscoveryInput): Effect.Effect<DiscoveryPage, ApiFailure>;
  options(input: DiscoveryOptionsInput): Effect.Effect<DiscoveryOptions, ApiFailure>;
};
export type SearchService = {
  list(input: SearchInput): Effect.Effect<SearchPage, ApiFailure>;
  suggestions(input: { query: string }): Effect.Effect<SearchPage, ApiFailure>;
};
export type PersonService = PersonMetadataService & {
  details(input: PersonInput): Effect.Effect<PersonDetail, ApiFailure>;
  credits(input: PersonCreditsInput): Effect.Effect<PersonCredit[], ApiFailure>;
};
/** Account preferences for a verified user; the router supplies the user ID from the session. */
export type PreferencesService = {
  region(userId: string): Effect.Effect<RegionPreference, ApiFailure>;
  setRegion(userId: string, input: RegionPreference): Effect.Effect<RegionPreference, ApiFailure>;
  providers(userId: string): Effect.Effect<ProviderPreference, ApiFailure>;
  setProviders(
    userId: string,
    input: ProviderPreference,
  ): Effect.Effect<ProviderPreference, ApiFailure>;
  providerOptions(input: RegionPreference): Effect.Effect<ProviderChoice[], ApiFailure>;
};
export type SystemListService = {
  options(userId: string, input: RegionPreference): Effect.Effect<ProviderChoice[], ApiFailure>;
  page(userId: string, input: SystemListPageInput): Effect.Effect<SystemListPage, ApiFailure>;
  memberships(
    userId: string,
    input: SystemListResourceInput,
  ): Effect.Effect<SystemListMembership, ApiFailure>;
  toggle(userId: string, input: SystemListToggleInput): Effect.Effect<SystemListToggle, ApiFailure>;
  move(userId: string, input: SystemListMoveInput): Effect.Effect<SystemListMoveResult, ApiFailure>;
};
export class CustomLists extends Context.Service<CustomLists, CustomListService>()(
  '@movies/api/CustomLists',
) {}
export class SystemLists extends Context.Service<SystemLists, SystemListService>()(
  '@movies/api/SystemLists',
) {}
export class Preferences extends Context.Service<Preferences, PreferencesService>()(
  '@movies/api/Preferences',
) {}
export class Person extends Context.Service<Person, PersonService>()('@movies/api/Person') {}
export class Search extends Context.Service<Search, SearchService>()('@movies/api/Search') {}
export class Home extends Context.Service<Home, HomeService>()('@movies/api/Home') {}
export class Catalog extends Context.Service<Catalog, CatalogService>()('@movies/api/Catalog') {}
export class Discovery extends Context.Service<Discovery, DiscoveryService>()(
  '@movies/api/Discovery',
) {}

export type ApiServices =
  | CustomLists
  | SystemLists
  | Preferences
  | Person
  | Search
  | Home
  | Catalog
  | Discovery;

export type ApiRuntime = Pick<ManagedRuntime.ManagedRuntime<ApiServices, never>, 'runPromise'>;
