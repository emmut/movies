import 'server-only';
import { createAdaptorServer } from '@hono/node-server';

type Fetch = Parameters<typeof createAdaptorServer>[0]['fetch'];

export async function serveApi(fetch: Fetch, port: number) {
  const active = new Set<Promise<unknown>>();
  const server = createAdaptorServer({
    async fetch(request, bindings) {
      const response = Promise.resolve(fetch(request, bindings));
      active.add(response);
      try {
        return await response;
      } finally {
        active.delete(response);
      }
    },
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => {
      server.off('error', reject);
      resolve();
    });
  });
  return {
    async close() {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
      // A caller can disconnect while a mutation still owns work in the runtime.
      await Promise.allSettled(active);
    },
  };
}
