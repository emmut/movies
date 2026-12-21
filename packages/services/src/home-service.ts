import 'server-only';
import { Home } from '@movies/api/effect-services';
import type { HomeService } from '@movies/api/effect-services';
import type { MediaCard, HomeMediaCategory } from '@movies/api/home';
import { toMediaCard, type TmdbCard } from '@movies/services/media-card';
import { Effect, Layer } from 'effect';

import { Tmdb } from './tmdb-reader';

const endpoints: Record<HomeMediaCategory, string> = {
  'now-playing-movies': '/movie/now_playing',
  'on-the-air-tv': '/tv/on_the_air',
  'upcoming-movies': '/movie/upcoming',
  'popular-tv': '/tv/popular',
  'top-rated-movies': '/movie/top_rated',
  'top-rated-tv': '/tv/top_rated',
};
export const homeLayer = Layer.effect(
  Home,
  Effect.gen(function* () {
    const tmdb = yield* Tmdb;
    const load = Effect.fnUntraced(function* (
      path: string,
      type: MediaCard['type'],
      region?: string,
    ) {
      const data = yield* tmdb.request<{ results: TmdbCard[] }>(path, { searchParams: { region } });
      return data.results.map((item) => toMediaCard(item, type));
    });
    return {
      list: Effect.fn('Home.list')(function* ({ category, region }) {
        const type = category.endsWith('movies') ? 'movie' : 'tv';
        const items = yield* load(endpoints[category], type, region);
        if (category !== 'upcoming-movies') {
          return items;
        }
        const playing = yield* load(endpoints['now-playing-movies'], 'movie', region);
        const playingIds = new Set(playing.map((item) => item.id));
        return items.filter((item) => !playingIds.has(item.id));
      }),
      trending({ type }) {
        return load(`/trending/${type}/day`, type);
      },
    } satisfies HomeService;
  }),
);
