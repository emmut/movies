import { getSeriesCastMembers } from '@movies/api/cast-members';
import 'server-only';
import { aggregateCreditMetadataSchema as aggregateSchema } from '@movies/api/metadata';
import type { CatalogService } from '@movies/api/router';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { tmdbImageUrl } from '@movies/services/media-card';
import { z } from 'zod';

const personSchema = z.object({
  credit_id: z.string(),
  id: z.number().int().positive(),
  name: z.string(),
  profile_path: z.string().nullable().default(null),
});
const creditsSchema = z.object({
  cast: z.array(personSchema.extend({ character: z.string().default('') })),
  crew: z.array(personSchema.extend({ job: z.string() })),
});

import { Effect } from 'effect';

import { createTmdbReader } from './tmdb-reader';

const seriesCast = Effect.fnUntraced(
  function* (tmdb: ReturnType<typeof createTmdbReader>, id: number) {
    const data = yield* tmdb.read(aggregateSchema, `/tv/${id}/aggregate_credits`);
    return getSeriesCastMembers(data.cast).map((person) => ({
      id: person.id,
      creditId: String(person.id),
      name: person.name,
      role: person.character,
      profileUrl: tmdbImageUrl(person.profile_path, 'w185'),
      episodeCount: person.episodeCount ?? 0,
    }));
  },
  Effect.orElseSucceed(() => null),
);

const writerJobs = new Set(['Writer', 'Screenplay', 'Story', 'Original Story']);

function creditPerson(person: z.infer<typeof personSchema>, role: string) {
  return {
    creditId: person.credit_id,
    id: person.id,
    name: person.name,
    role,
    profileUrl: tmdbImageUrl(person.profile_path, 'w185'),
  };
}

/** Billed order and writing credits match the web movie/TV credits sections. */
export function createCatalogCreditsService(fetchTmdb: TmdbFetch): Pick<CatalogService, 'credits'> {
  const tmdb = createTmdbReader(fetchTmdb);
  return {
    credits: Effect.fn('Catalog.credits')(function* ({ id, type }) {
      if (type === 'tv') {
        const cast = yield* seriesCast(tmdb, id);
        if (cast) {
          return { cast, directors: [], writers: [] };
        }
      }
      const data = yield* tmdb.read(creditsSchema, `/${type}/${id}/credits`);
      const cast = data.cast.map((person) => creditPerson(person, person.character));
      if (type !== 'movie') {
        return { cast, directors: [], writers: [] };
      }
      const crew = data.crew.map((person) => creditPerson(person, person.job));
      return {
        crew,
        cast,
        directors: crew.filter((person) => person.role === 'Director'),
        writers: crew.filter((person) => writerJobs.has(person.role)),
      };
    }),
  };
}
