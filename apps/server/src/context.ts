import 'server-only';
import { fromPromise } from '@movies/api/effect-errors';
import type { ApiRuntime } from '@movies/api/effect-services';
import type { AppContext } from '@movies/api/router';
import type { Auth } from '@movies/auth';
import { Effect } from 'effect';

/** Keep public catalog reads database-free; private procedures resolve the Better Auth session. */
export function createContext(
  runtime: ApiRuntime,
  headers: Headers,
  auth?: Pick<Auth, 'api'>,
  onMutation?: AppContext['onMutation'],
): AppContext {
  const session = auth
    ? fromPromise(() => auth.api.getSession({ headers, query: { disableCookieCache: true } })).pipe(
        Effect.map((session) => {
          if (!session) {
            return null;
          }
          const { id, name, email, image, isAnonymous } = session.user;
          return { id, name, email, image: image ?? null, isAnonymous: isAnonymous ?? false };
        }),
      )
    : Effect.succeed(null);
  return { runtime, session, onMutation };
}
