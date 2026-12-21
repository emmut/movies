import 'server-only';
import { ORPCError, os, type RouterClient, type InferSchemaOutput } from '@orpc/server';
import { Effect } from 'effect';
import { z } from 'zod';

import {
  catalogDetailInput,
  catalogDetailSchema,
  type CatalogDetail,
  type CatalogDetailInput,
} from './catalog';
import {
  catalogTitleInput,
  directWatchLinksSchema,
  catalogCreditsSchema,
  type CatalogCredits,
  catalogRelatedInput,
  trailerSchema,
  providerGroupsSchema,
  relatedTitlesSchema,
  type CatalogTitleInput,
  type CatalogRelatedInput,
  type Trailer,
  type ProviderGroups,
} from './catalog-support';
import { customListContracts, type CustomListService } from './custom-lists';
import {
  discoveryFacetInput,
  discoveryChoice,
  type DiscoveryFacetInput,
  type DiscoveryChoice,
  discoveryInput,
  discoveryOptionsInput,
  discoveryPageSchema,
  discoveryOptionsSchema,
  type DiscoveryInput,
  type DiscoveryOptionsInput,
  type DiscoveryPage,
  type DiscoveryOptions,
} from './discover';
import { type ApiFailure } from './effect-errors';
import {
  type ApiRuntime,
  type ApiServices,
  Catalog,
  CustomLists,
  Discovery,
  Home,
  Person,
  Preferences,
  Search,
  SystemLists,
} from './effect-services';
import { homeListInput, trendingInput, mediaCardSchema, type MediaCard } from './home';
import {
  imdbRatingSchema,
  catalogImdbSchema,
  imdbIdSchema,
  imdbTitleSchema,
  type ImdbTitle,
  type CatalogImdb,
} from './imdb';
import {
  movieMetadataSchema,
  tvMetadataSchema,
  movieCreditMetadataSchema,
  tvCreditMetadataSchema,
  aggregateCreditMetadataSchema,
  availabilitySchema,
  externalIdsSchema,
  personMetadataSchema,
  personMovieCreditsSchema,
  personTvCreditsSchema,
  genreRecordsSchema,
  providerRecordSchema,
  certificationSchema,
  ratingInput,
  type CatalogMetadataService,
  type PersonMetadataService,
} from './metadata';
import type { MutationEffect, MutationEvent } from './mutation-effects';
import {
  pdpExtrasSchema,
  seasonInput,
  seasonPageSchema,
  collectionPageSchema,
  pdpEntityInput,
  keywordInput,
  keywordPageSchema,
  type PdpService,
} from './pdp';
import {
  personInput,
  personCreditsInput,
  personDetailSchema,
  personCreditSchema,
  type PersonCredit,
  type PersonInput,
  type PersonCreditsInput,
  type PersonDetail,
} from './person';
import {
  regionPreferenceSchema,
  providerPreferenceSchema,
  providerChoicesSchema,
  type RegionPreference,
  type ProviderPreference,
  type ProviderChoice,
} from './preferences';
import { reviewsInput, reviewsPageSchema, type ReviewsInput, type ReviewsPage } from './reviews';
import { searchInput, searchPageSchema, type SearchInput, type SearchPage } from './search';
import { sessionUserSchema, type SessionUser } from './session';
import {
  systemListPageInput,
  systemListPageSchema,
  systemListToggleInput,
  systemListToggleSchema,
  systemListResourceInput,
  systemListMembershipSchema,
  systemListMoveInput,
  systemListMoveResultSchema,
  type SystemListMoveResult,
  type SystemListToggle,
  type SystemListPageInput,
  type SystemListPage,
  type SystemListResourceInput,
  type SystemListMembership,
  type SystemListToggleInput,
  type SystemListMoveInput,
} from './system-lists';
import type { DirectWatchLink } from './tmdb-types/watch-provider';

// Services are supplied by the host, so the router has no app, env, or database dependencies.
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
    rating(
      input: z.infer<typeof ratingInput>,
    ): Effect.Effect<z.infer<typeof imdbRatingSchema> | null, ApiFailure>;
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
export type AppServices = {
  customLists: CustomListService;
  systemLists: SystemListService;
  preferences: PreferencesService;
  person: PersonService;
  search: SearchService;
  home: HomeService;
  catalog: CatalogService;
  discovery: DiscoveryService;
};
export type AppContext = {
  runtime: ApiRuntime;
  session: Effect.Effect<SessionUser | null, ApiFailure>;
  onMutation?: (event: MutationEvent) => Effect.Effect<void>;
};

function effectHandler<C extends AppContext & { completeWrite?: boolean }, Input, Output>(
  handler: (options: {
    context: C;
    input: Input;
  }) => Effect.Effect<Output, ApiFailure, ApiServices>,
) {
  return (options: { context: C; input: Input; path: readonly string[]; signal?: AbortSignal }) => {
    const { context, path, signal } = options;
    const program = handler(options).pipe(
      Effect.mapError((error) => {
        switch (error._tag) {
          case 'NotFound':
            return new ORPCError('NOT_FOUND', { message: error.publicMessage });
          case 'Conflict':
            return new ORPCError('CONFLICT');
          case 'OperationError':
            return error.cause;
        }
      }),
      Effect.withSpan(path.join('.')),
    );
    return context.runtime.runPromise(program, {
      signal: context.completeWrite ? undefined : signal,
    });
  };
}

const procedure = os.$context<AppContext>();

/** Ownership comes from the verified session, including anonymous accounts. */
const authedProcedure = procedure
  .errors({ UNAUTHORIZED: { message: 'Sign in to continue' } })
  .use(async ({ context, next, errors, signal }) => {
    const user = await context.runtime.runPromise(context.session, { signal });
    if (!user) {
      throw errors.UNAUTHORIZED();
    }
    return next({ context: { user } });
  });

/** Let successful writes finish their write-through and invalidation even if the caller disconnects. */
function mutationProcedure<TSchema extends z.ZodType>(
  schema: TSchema,
  effect: (input: InferSchemaOutput<TSchema>) => MutationEffect,
) {
  return authedProcedure.input(schema).use(async ({ context, next }, input) => {
    const result = await next({ context: { completeWrite: true } });
    const onMutation = context.onMutation;
    if (onMutation) {
      await context.runtime.runPromise(onMutation({ ...effect(input), userId: context.user.id }));
    }
    return result;
  });
}

const customListErrors = {
  NOT_FOUND: { message: 'List or item not found' },
  CONFLICT: { message: 'Item already in list' },
};

export const appRouter = {
  customLists: {
    index: authedProcedure
      .input(customListContracts.index.input)
      .output(customListContracts.index.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.index(context.user.id, input)),
        ),
      ),
    details: authedProcedure
      .input(customListContracts.details.input)
      .output(customListContracts.details.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.details(context.user.id, input)),
        ),
      ),
    create: mutationProcedure(customListContracts.create.input, () => ({ domain: 'customLists' }))
      .output(customListContracts.create.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.create(context.user.id, input)),
        ),
      ),
    update: mutationProcedure(customListContracts.update.input, (input) => ({
      domain: 'customLists',
      listId: input.listId,
    }))
      .output(customListContracts.update.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.update(context.user.id, input)),
        ),
      ),
    delete: mutationProcedure(customListContracts.delete.input, (input) => ({
      domain: 'customLists',
      listId: input.listId,
    }))
      .output(customListContracts.delete.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.delete(context.user.id, input)),
        ),
      ),
    add: mutationProcedure(customListContracts.add.input, (input) => ({
      domain: 'customLists',
      listId: input.listId,
      resource: { resourceId: input.resourceId, resourceType: input.resourceType },
    }))
      .output(customListContracts.add.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.add(context.user.id, input)),
        ),
      ),
    remove: mutationProcedure(customListContracts.remove.input, (input) => ({
      domain: 'customLists',
      listId: input.listId,
      resource: { resourceId: input.resourceId, resourceType: input.resourceType },
    }))
      .output(customListContracts.remove.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.remove(context.user.id, input)),
        ),
      ),
    status: authedProcedure
      .input(customListContracts.status.input)
      .output(customListContracts.status.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.status(context.user.id, input)),
        ),
      ),
    move: mutationProcedure(customListContracts.move.input, (input) => ({
      domain: 'customLists',
      listId: input.listId,
    }))
      .output(customListContracts.move.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.move(context.user.id, input)),
        ),
      ),
    moveItem: mutationProcedure(customListContracts.moveItem.input, () => ({
      domain: 'customLists',
    }))
      .output(customListContracts.moveItem.output)
      .errors(customListErrors)
      .handler(
        effectHandler(({ input, context }) =>
          CustomLists.use((service) => service.moveItem(context.user.id, input)),
        ),
      ),
  },
  systemLists: {
    options: authedProcedure
      .input(regionPreferenceSchema)
      .output(providerChoicesSchema)
      .handler(
        effectHandler(({ input, context }) =>
          SystemLists.use((service) => service.options(context.user.id, input)),
        ),
      ),
    page: authedProcedure
      .input(systemListPageInput)
      .output(systemListPageSchema)
      .handler(
        effectHandler(({ input, context }) =>
          SystemLists.use((service) => service.page(context.user.id, input)),
        ),
      ),
    memberships: authedProcedure
      .input(systemListResourceInput)
      .output(systemListMembershipSchema)
      .handler(
        effectHandler(({ input, context }) =>
          SystemLists.use((service) => service.memberships(context.user.id, input)),
        ),
      ),
    toggle: mutationProcedure(systemListToggleInput, (input) => ({
      domain: 'systemLists',
      listType: input.listType,
      resource: { resourceId: input.resourceId, resourceType: input.resourceType },
    }))
      .output(systemListToggleSchema)
      .handler(
        effectHandler(({ input, context }) =>
          SystemLists.use((service) => service.toggle(context.user.id, input)),
        ),
      ),
    move: mutationProcedure(systemListMoveInput, (input) => ({
      domain: 'systemLists',
      listType: input.listType,
    }))
      .output(systemListMoveResultSchema)
      .errors({ NOT_FOUND: { message: 'Item not found' } })
      .handler(
        effectHandler(({ input, context }) =>
          SystemLists.use((service) => service.move(context.user.id, input)),
        ),
      ),
  },
  session: {
    current: procedure
      .output(sessionUserSchema.nullable())
      .handler(effectHandler(({ context }) => context.session)),
  },
  preferences: {
    providers: authedProcedure
      .output(providerPreferenceSchema)
      .handler(
        effectHandler(({ context }) =>
          Preferences.use((service) => service.providers(context.user.id)),
        ),
      ),
    setProviders: mutationProcedure(providerPreferenceSchema, () => ({ domain: 'preferences' }))
      .output(providerPreferenceSchema)
      .handler(
        effectHandler(({ input, context }) =>
          Preferences.use((service) => service.setProviders(context.user.id, input)),
        ),
      ),
    providerOptions: authedProcedure
      .input(regionPreferenceSchema)
      .output(providerChoicesSchema)
      .handler(
        effectHandler(({ input }) => Preferences.use((service) => service.providerOptions(input))),
      ),
    region: authedProcedure
      .output(regionPreferenceSchema)
      .handler(
        effectHandler(({ context }) =>
          Preferences.use((service) => service.region(context.user.id)),
        ),
      ),
    setRegion: mutationProcedure(regionPreferenceSchema, () => ({ domain: 'preferences' }))
      .output(regionPreferenceSchema)
      .handler(
        effectHandler(({ input, context }) =>
          Preferences.use((service) => service.setRegion(context.user.id, input)),
        ),
      ),
  },
  person: {
    profile: procedure
      .input(personInput)
      .output(personMetadataSchema)
      .handler(effectHandler(({ input }) => Person.use((service) => service.profile(input)))),
    movieCredits: procedure
      .input(personInput)
      .output(personMovieCreditsSchema)
      .handler(effectHandler(({ input }) => Person.use((service) => service.movieCredits(input)))),
    tvCredits: procedure
      .input(personInput)
      .output(personTvCreditsSchema)
      .handler(effectHandler(({ input }) => Person.use((service) => service.tvCredits(input)))),
    details: procedure
      .input(personInput)
      .output(personDetailSchema)
      .errors({ NOT_FOUND: { message: 'Person not found' } })
      .handler(effectHandler(({ input }) => Person.use((service) => service.details(input)))),
    credits: procedure
      .input(personCreditsInput)
      .output(z.array(personCreditSchema))
      .handler(effectHandler(({ input }) => Person.use((service) => service.credits(input)))),
  },
  search: {
    suggestions: procedure
      .input(searchInput.pick({ query: true }))
      .output(searchPageSchema)
      .handler(effectHandler(({ input }) => Search.use((service) => service.suggestions(input)))),
    list: procedure
      .input(searchInput)
      .output(searchPageSchema)
      .handler(effectHandler(({ input }) => Search.use((service) => service.list(input)))),
  },
  discovery: {
    genres: procedure
      .input(discoveryOptionsInput.pick({ type: true }))
      .output(genreRecordsSchema)
      .handler(effectHandler(({ input }) => Discovery.use((service) => service.genres(input)))),
    providerCatalog: procedure
      .input(discoveryOptionsInput)
      .output(z.array(providerRecordSchema))
      .handler(
        effectHandler(({ input }) => Discovery.use((service) => service.providerCatalog(input))),
      ),
    facets: procedure
      .input(discoveryFacetInput)
      .output(z.array(discoveryChoice))
      .handler(effectHandler(({ input }) => Discovery.use((service) => service.facets(input)))),
    list: procedure
      .input(discoveryInput)
      .output(discoveryPageSchema)
      .handler(effectHandler(({ input }) => Discovery.use((service) => service.list(input)))),
    options: procedure
      .input(discoveryOptionsInput)
      .output(discoveryOptionsSchema)
      .handler(effectHandler(({ input }) => Discovery.use((service) => service.options(input)))),
  },
  catalog: {
    movieDetails: procedure
      .input(pdpEntityInput)
      .output(movieMetadataSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.movieDetails(input)))),
    tvDetails: procedure
      .input(pdpEntityInput)
      .output(tvMetadataSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.tvDetails(input)))),
    movieCredits: procedure
      .input(pdpEntityInput)
      .output(movieCreditMetadataSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.movieCredits(input)))),
    tvCredits: procedure
      .input(pdpEntityInput)
      .output(tvCreditMetadataSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.tvCredits(input)))),
    aggregateCredits: procedure
      .input(pdpEntityInput)
      .output(aggregateCreditMetadataSchema)
      .handler(
        effectHandler(({ input }) => Catalog.use((service) => service.aggregateCredits(input))),
      ),
    availability: procedure
      .input(catalogTitleInput)
      .output(availabilitySchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.availability(input)))),
    externalIds: procedure
      .input(catalogTitleInput)
      .output(externalIdsSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.externalIds(input)))),
    certification: procedure
      .input(catalogDetailInput)
      .output(certificationSchema)
      .handler(
        effectHandler(({ input }) => Catalog.use((service) => service.certification(input))),
      ),
    rating: procedure
      .input(ratingInput)
      .output(imdbRatingSchema.nullable())
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.rating(input)))),
    resolveImdb: procedure
      .input(z.object({ imdbId: imdbIdSchema }))
      .output(imdbTitleSchema.nullable())
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.resolveImdb(input)))),
    watchLinks: procedure
      .input(catalogTitleInput)
      .output(directWatchLinksSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.watchLinks(input)))),
    extras: procedure
      .input(catalogDetailInput)
      .output(pdpExtrasSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.extras(input)))),
    season: procedure
      .input(seasonInput)
      .output(seasonPageSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.season(input)))),
    collection: procedure
      .input(pdpEntityInput)
      .output(collectionPageSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.collection(input)))),
    keyword: procedure
      .input(keywordInput)
      .output(keywordPageSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.keyword(input)))),
    imdb: procedure
      .input(catalogTitleInput)
      .output(catalogImdbSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.imdb(input)))),
    reviews: procedure
      .input(reviewsInput)
      .output(reviewsPageSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.reviews(input)))),
    credits: procedure
      .input(catalogTitleInput)
      .output(catalogCreditsSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.credits(input)))),
    trailer: procedure
      .input(catalogTitleInput)
      .output(trailerSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.trailer(input)))),
    providers: procedure
      .input(catalogDetailInput)
      .output(providerGroupsSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.providers(input)))),
    related: procedure
      .input(catalogRelatedInput)
      .output(relatedTitlesSchema)
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.related(input)))),
    details: procedure
      .input(catalogDetailInput)
      .output(catalogDetailSchema)
      .errors({ NOT_FOUND: { message: 'Title not found' } })
      .handler(effectHandler(({ input }) => Catalog.use((service) => service.details(input)))),
  },
  home: {
    list: procedure
      .input(homeListInput)
      .output(z.array(mediaCardSchema))
      .handler(effectHandler(({ input }) => Home.use((service) => service.list(input)))),
    trending: procedure
      .input(trendingInput)
      .output(z.array(mediaCardSchema))
      .handler(effectHandler(({ input }) => Home.use((service) => service.trending(input)))),
  },
};
export type AppRouterClient = RouterClient<typeof appRouter>;
