import { once, EventEmitter } from 'node:events';

import { createAdaptorServer } from '@hono/node-server';
import { serveApi } from '@server/serve-api';
import { beforeEach, expect, it, vi } from 'vite-plus/test';

vi.mock('@hono/node-server', () => ({ createAdaptorServer: vi.fn() }));

class Server extends EventEmitter {
  listen(_port: number, ready: () => void) {
    ready();
  }

  close(closed: (error?: Error) => void) {
    closed();
  }
}

beforeEach(() => {
  vi.resetAllMocks();
});

it('waits for detached requests to finish after the listener has closed', async () => {
  const server = new Server();
  const closed = vi.spyOn(server, 'close');
  vi.mocked(createAdaptorServer).mockReturnValue(server as never);
  const finish = new EventEmitter();
  const fetch = vi.fn(async () => {
    await once(finish, 'write');
    return Response.json({ success: true });
  });

  const api = await serveApi(fetch, 3001);
  const request = vi
    .mocked(createAdaptorServer)
    .mock.calls[0][0].fetch(new Request('http://localhost/rpc'), {} as never);
  const done = vi.fn();
  const stopping = api.close().then(done);
  await Promise.resolve();
  expect(closed).toHaveBeenCalledOnce();
  expect(done).not.toHaveBeenCalled();

  finish.emit('write');
  await expect(request).resolves.toBeInstanceOf(Response);
  await stopping;
  expect(done).toHaveBeenCalledOnce();
});

it('propagates an error while the server is opening the listener', async () => {
  const server = new Server();
  vi.spyOn(server, 'listen').mockImplementation(() => {
    server.emit('error', new Error('port in use'));
  });
  vi.mocked(createAdaptorServer).mockReturnValue(server as never);

  await expect(serveApi(vi.fn(), 3001)).rejects.toThrow('port in use');
});
