import { buildDiscoverSearchParams } from '@movies/api/discover-params';
import 'server-only';
import { Discovery } from '@movies/api/effect-services';
import type { DiscoveryService } from '@movies/api/effect-services';
import { providerRecordSchema } from '@movies/api/metadata';
import { isOriginCountryCode } from '@movies/config/countries';
import { discoveryFacets } from '@movies/services/discovery-facets';
import { tmdbCardSchema, toMediaCard } from '@movies/services/media-card';
import { readWatchProviders, toProviderChoices } from '@movies/services/watch-provider-options';
import { Effect, Layer } from 'effect';
import { z } from 'zod';

import { Tmdb, decode } from './tmdb-reader';

const pageSchema = z.object({
  results: z.array(tmdbCardSchema),
  total_pages: z.number().int().nonnegative(),
  total_results: z.number().int().nonnegative(),
});
const genreSchema = z.object({
  genres: z.array(z.object({ id: z.number().int().positive(), name: z.string() })),
});
const countrySchema = z.array(
  z.object({ iso_3166_1: z.string().regex(/^[A-Z]{2}$/), english_name: z.string() }),
);

export const discoveryLayer = Layer.effect(
  Discovery,
  Effect.gen(function* () {
    const tmdb = yield* Tmdb;
    const readGenres = Effect.fnUntraced(function* ({ type }: { type: 'movie' | 'tv' }) {
      const data = yield* tmdb.read(genreSchema, '/genre/' + type + '/list');
      return data.genres;
    });
    return {
      genres: readGenres,
      providerCatalog: Effect.fn('Discovery.providerCatalog')(function* ({ type, region }) {
        return yield* decode(
          z.array(providerRecordSchema),
          yield* readWatchProviders(tmdb, type, region),
        );
      }),
      facets: yield* discoveryFacets,
      list: Effect.fn('Discovery.list')(function* (input) {
        const data = yield* tmdb.read(pageSchema, '/discover/' + input.type, {
          searchParams: buildDiscoverSearchParams({
            genreIds: input.genreIds,
            keywordIds: input.keywordIds,
            companyIds: input.companyIds,
            networkIds: input.type === 'tv' ? input.networkIds : [],
            page: input.page,
            sortBy: input.sortBy,
            watchRegion: input.region,
            watchProviders: input.providerIds.join('|') || undefined,
            withRuntimeLte: input.runtime,
            withOriginCountry: input.originCountries.join('|') || undefined,
          }),
        });
        return {
          items: data.results.map((item) => toMediaCard(item, input.type)),
          totalPages: Math.min(500, data.total_pages),
          totalResults: data.total_results,
        };
      }),
      options: Effect.fn('Discovery.options')(function* ({ type, region }) {
        const [genres, providerData, countries] = yield* Effect.all(
          [
            readGenres({ type }),
            readWatchProviders(tmdb, type, region),
            tmdb.read(countrySchema, '/configuration/countries'),
          ],
          { concurrency: 'unbounded' },
        );
        return {
          genres,
          providers: toProviderChoices(
            providerData.sort((a, b) => a.display_priority - b.display_priority),
          ),
          countries: countries
            .filter((country) => isOriginCountryCode(country.iso_3166_1))
            .map((country) => ({ code: country.iso_3166_1, name: country.english_name }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        };
      }),
    } satisfies DiscoveryService;
  }),
);
