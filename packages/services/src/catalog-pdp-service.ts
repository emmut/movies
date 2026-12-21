import 'server-only';
import { OperationError } from '@movies/api/effect-errors';
import {
  productionCompanySchema,
  seasonSummarySchema,
  episodeSchema,
  seasonPageSchema,
  collectionPageSchema,
  type PdpService,
} from '@movies/api/pdp';
import {
  getGalleryImages,
  getKeywords,
  getPlayableVideos,
  getRegionalReleases,
} from '@movies/api/pdp-extra-content';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { tmdbCardSchema, toMediaCard } from '@movies/services/media-card';
import { Effect } from 'effect';
import { z } from 'zod';

import { createTmdbReader } from './tmdb-reader';

const id = z.number().int().positive();
const extrasSchema = z.object({
  id,
  production_companies: z.array(productionCompanySchema).default([]),
  networks: z.array(productionCompanySchema).default([]),
  belongs_to_collection: z.object({ id, name: z.string() }).nullish(),
  images: z
    .object({
      backdrops: z.array(z.object({ file_path: z.string() })),
      posters: z.array(z.object({ file_path: z.string() })),
    })
    .optional(),
  keywords: z
    .object({
      keywords: z.array(z.object({ id, name: z.string() })).optional(),
      results: z.array(z.object({ id, name: z.string() })).optional(),
    })
    .optional(),
  videos: z
    .object({
      id: id.default(1),
      results: z.array(
        z.object({
          id: z.string(),
          key: z.string(),
          name: z.string(),
          type: z.string(),
          site: z.string(),
          official: z.boolean().default(false),
          published_at: z.string().default(''),
          size: z.number().default(0),
          iso_639_1: z.string().default(''),
          iso_3166_1: z.string().default(''),
        }),
      ),
    })
    .optional(),
  release_dates: z
    .object({
      id: id.default(1),
      results: z.array(
        z.object({
          iso_3166_1: z.string(),
          release_dates: z.array(
            z.object({
              certification: z.string().default(''),
              iso_639_1: z.string().default(''),
              release_date: z.string(),
              type: z.number(),
            }),
          ),
        }),
      ),
    })
    .optional(),
  seasons: z.array(seasonSummarySchema).default([]),
  next_episode_to_air: episodeSchema.nullish(),
  last_episode_to_air: episodeSchema.nullish(),
});

const keywordSchema = z.object({ name: z.string() });
const keywordTitlesSchema = z.object({
  results: z.array(tmdbCardSchema),
  total_pages: z.number().int().nonnegative(),
});
const MAX_TMDB_PAGES = 500;

export function createCatalogPdpService(fetchTmdb: TmdbFetch): PdpService {
  const tmdb = createTmdbReader(fetchTmdb);
  return {
    extras: Effect.fn('Catalog.extras')(function* ({ id, type, region }) {
      const item = yield* tmdb.read(extrasSchema, `/${type}/${id}`, {
        searchParams: {
          append_to_response:
            type === 'movie' ? 'images,keywords,videos,release_dates' : 'images,keywords,videos',
          include_image_language: 'en,null',
        },
      });
      if (item.id !== id) {
        return yield* new OperationError({
          cause: new Error('Upstream title identifier mismatch'),
        });
      }
      return {
        companies: item.production_companies,
        networks: type === 'tv' ? item.networks : [],
        collection: item.belongs_to_collection ?? null,
        images: getGalleryImages(item.images),
        videos: getPlayableVideos(item.videos),
        keywords: getKeywords(item.keywords),
        releases: getRegionalReleases(item.release_dates, region),
        seasons: item.seasons,
        next: item.next_episode_to_air ?? null,
        latest: item.last_episode_to_air ?? null,
      };
    }),
    season({ id, season }) {
      return tmdb.read(seasonPageSchema, `/tv/${id}/season/${season}`);
    },
    collection({ id }) {
      return tmdb.read(collectionPageSchema, `/collection/${id}`);
    },
    keyword: Effect.fn('Catalog.keyword')(function* ({ id, type, page, region }) {
      const [keyword, data] = yield* Effect.all(
        [
          tmdb.read(keywordSchema, `/keyword/${id}`),
          tmdb.read(keywordTitlesSchema, `/discover/${type}`, {
            searchParams: {
              with_keywords: id,
              page,
              region,
              include_adult: 'false',
              sort_by: 'popularity.desc',
            },
          }),
        ],
        { concurrency: 'unbounded' },
      );
      return {
        name: keyword.name,
        items: data.results.map((item) => toMediaCard(item, type)),
        page,
        totalPages: Math.min(data.total_pages, MAX_TMDB_PAGES),
      };
    }),
  };
}
