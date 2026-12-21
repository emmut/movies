import type { CatalogDetail, CatalogDetailInput } from '@movies/api/catalog';
import {
  pickMovieCertification,
  pickTvCertification,
  type MovieReleaseDatesResponse,
  type TvContentRatingsResponse,
} from '@movies/api/certifications';
import 'server-only';
import { fromSync, OperationError, type ApiFailure } from '@movies/api/effect-errors';
import {
  movieMetadataSchema,
  tvMetadataSchema,
  titleMetadataSchema,
  titleRuntimeSchema,
} from '@movies/api/metadata';
import type { CatalogService } from '@movies/api/router';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { createCatalogCreditsService } from '@movies/services/catalog-credits-service';
import {
  createCatalogImdbService,
  type CatalogImdbOptions,
} from '@movies/services/catalog-imdb-service';
import { createCatalogPdpService } from '@movies/services/catalog-pdp-service';
import { createCatalogReviewsService } from '@movies/services/catalog-reviews-service';
import { createCatalogSupportService } from '@movies/services/catalog-support-service';
import { publicWebUrl, tmdbImageUrl } from '@movies/services/media-card';
import {
  createWatchLinksService,
  type WikidataClaimsReader,
} from '@movies/services/watch-links-service';
import { Effect } from 'effect';
import { z } from 'zod';

import { createCatalogMetadataService } from './catalog-metadata-service';
import { createTmdbReader, mapTmdbNotFound } from './tmdb-reader';

const text = z
  .string()
  .nullish()
  .transform((value) => value ?? '');
const detailsSchema = titleMetadataSchema
  .omit({
    production_companies: true,
    original_language: true,
  })
  .extend({
    ...movieMetadataSchema.pick({
      original_title: true,
      release_date: true,
      budget: true,
      revenue: true,
    }).shape,
    ...tvMetadataSchema.pick({
      original_name: true,
      first_air_date: true,
      last_air_date: true,
      number_of_seasons: true,
      number_of_episodes: true,
      episode_run_time: true,
      created_by: true,
    }).shape,
    title: text,
    name: text,
    runtime: titleRuntimeSchema,
    networks: z.array(z.object({ name: z.string() })).default([]),
  });

export function createCatalogService(
  fetchTmdb: TmdbFetch,
  imdbOptions: CatalogImdbOptions & { readWikidataClaims?: WikidataClaimsReader } = {},
): CatalogService {
  const tmdb = createTmdbReader(fetchTmdb);

  const readCertification = Effect.fn('Catalog.certification')(function* ({
    id,
    type,
    region,
  }: CatalogDetailInput) {
    if (type === 'movie') {
      const data = yield* tmdb.request<MovieReleaseDatesResponse>(`/movie/${id}/release_dates`);
      return yield* fromSync(() => pickMovieCertification(data.results, region));
    }
    const data = yield* tmdb.request<TvContentRatingsResponse>(`/tv/${id}/content_ratings`);
    return yield* fromSync(() => pickTvCertification(data.results, region));
  });

  const loadDetails = Effect.fnUntraced(function* ({ id, type }: CatalogDetailInput) {
    const details = yield* tmdb
      .read(detailsSchema, `/${type}/${id}`)
      .pipe(Effect.mapError((error) => mapTmdbNotFound(error, 'Title not found')));
    if (details.id !== id) {
      return yield* new OperationError({ cause: new Error('Upstream title identifier mismatch') });
    }
    const title = type === 'movie' ? details.title : details.name;
    if (!title.trim()) {
      return yield* new OperationError({ cause: new Error('Upstream title is missing') });
    }
    return details;
  });

  return {
    ...createCatalogMetadataService(fetchTmdb),
    ...createCatalogSupportService(fetchTmdb),
    certification: readCertification,
    ...createWatchLinksService(fetchTmdb, undefined, imdbOptions.readWikidataClaims),
    ...createCatalogPdpService(fetchTmdb),
    ...createCatalogCreditsService(fetchTmdb),
    ...createCatalogImdbService(fetchTmdb, imdbOptions),
    ...createCatalogReviewsService(fetchTmdb),
    details: Effect.fn('Catalog.details')(function* (
      input: CatalogDetailInput,
    ): Effect.fn.Return<CatalogDetail, ApiFailure> {
      const [item, rating] = yield* Effect.all(
        [
          loadDetails(input),
          readCertification(input).pipe(
            Effect.catch(({ cause }) =>
              Effect.sync(() => {
                console.error('Could not load title certification', { ...input, error: cause });
                return null;
              }),
            ),
          ),
        ],
        { concurrency: 'unbounded' },
      );
      const common = {
        id: item.id,
        title: input.type === 'movie' ? item.title : item.name,
        posterUrl: tmdbImageUrl(item.poster_path, 'w500'),
        backdropUrl: tmdbImageUrl(item.backdrop_path, 'w1280'),
        releaseDate: input.type === 'movie' ? item.release_date : item.first_air_date,
        rating: item.vote_average,
        overview: item.overview,
        tagline: item.tagline,
        genres: item.genres,
        voteCount: item.vote_count,
        popularity: item.popularity,
        originalTitle: input.type === 'movie' ? item.original_title : item.original_name,
        status: item.status,
        languages: item.spoken_languages.map((language) => language.english_name),
        originCountries: item.origin_country,
        homepage: publicWebUrl(item.homepage),
        certification: rating,
      };
      if (input.type === 'movie') {
        return {
          ...common,
          type: 'movie',
          runtime: item.runtime ?? null,
          budget: item.budget,
          revenue: item.revenue,
        };
      }
      return {
        ...common,
        type: 'tv',
        seasons: item.number_of_seasons,
        episodes: item.number_of_episodes,
        episodeRuntimes: item.episode_run_time,
        lastAirDate: item.last_air_date,
        networks: item.networks.map((network) => network.name),
        creators: item.created_by.map((person) => ({
          id: person.id,
          creditId: person.credit_id || 'creator:' + person.id,
          name: person.name,
          role: 'Creator',
          profileUrl: tmdbImageUrl(person.profile_path, 'w185'),
        })),
      };
    }),
  };
}
