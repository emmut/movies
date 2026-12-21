import 'server-only';
import type { CatalogDetailInput } from '@movies/api/catalog';
import {
  pickYoutubeTrailer,
  type CatalogRelatedInput,
  type CatalogTitleInput,
} from '@movies/api/catalog-support';
import type { CatalogService } from '@movies/api/router';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import {
  publicWebUrl,
  tmdbCardSchema,
  tmdbImageUrl,
  toMediaCard,
} from '@movies/services/media-card';
import { Effect } from 'effect';
import { z } from 'zod';

import { createTmdbReader } from './tmdb-reader';

const videosSchema = z.object({
  results: z.array(z.object({ key: z.string(), site: z.string(), type: z.string() })),
});
const providerSchema = z.object({
  provider_id: z.number().int().positive(),
  provider_name: z.string(),
  logo_path: z.string().nullable(),
});
const regionProvidersSchema = z.object({
  link: z.string().optional(),
  free: z.array(providerSchema).default([]),
  ads: z.array(providerSchema).default([]),
  flatrate: z.array(providerSchema).default([]),
  rent: z.array(providerSchema).default([]),
  buy: z.array(providerSchema).default([]),
});
const providersSchema = z.object({ results: z.record(z.string(), regionProvidersSchema) });
const cardsSchema = z.object({ results: z.array(tmdbCardSchema) });

/** Missing/invalid upstream links use TMDB's documented watch page. */
function watchLink(link: string | undefined, { id, type }: CatalogDetailInput) {
  return publicWebUrl(link ?? null) ?? `https://www.themoviedb.org/${type}/${id}/watch`;
}

function providerCard(item: z.infer<typeof providerSchema>) {
  return {
    id: item.provider_id,
    name: item.provider_name,
    logoUrl: tmdbImageUrl(item.logo_path, 'w92'),
  };
}

export function createCatalogSupportService(
  fetchTmdb: TmdbFetch,
): Pick<CatalogService, 'trailer' | 'providers' | 'related'> {
  const tmdb = createTmdbReader(fetchTmdb);
  return {
    trailer: Effect.fn('Catalog.trailer')(function* ({ id, type }: CatalogTitleInput) {
      const data = yield* tmdb.read(videosSchema, `/${type}/${id}/videos`);
      const key = pickYoutubeTrailer(data.results);
      return key ? { key } : null;
    }),
    providers: Effect.fn('Catalog.providers')(function* (input: CatalogDetailInput) {
      const data = yield* tmdb.read(providersSchema, `/${input.type}/${input.id}/watch/providers`);
      const selected = data.results[input.region];
      const groups = selected ?? regionProvidersSchema.parse({});
      return {
        link: watchLink(groups.link, input),
        free: groups.free.map(providerCard),
        ads: groups.ads.map(providerCard),
        streaming: groups.flatrate.map(providerCard),
        rent: groups.rent.map(providerCard),
        buy: groups.buy.map(providerCard),
      };
    }),
    related: Effect.fn('Catalog.related')(function* ({
      id,
      type,
      region,
      kind,
    }: CatalogRelatedInput) {
      const data = yield* tmdb.read(cardsSchema, `/${type}/${id}/${kind}`, {
        searchParams: { region },
      });
      return data.results.map((item) => toMediaCard(item, type));
    }),
  };
}
