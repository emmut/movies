import { Writable } from 'node:stream';

import { createRequestLogger, effectLoggerLayer } from '@server/logger';
import { createTestApp, mockServices } from '@server/test-services';
import { Effect } from 'effect';
import { pino, type Logger } from 'pino';
import { describe, expect, it, vi } from 'vite-plus/test';

type LogLine = {
  method: string;
  path: string;
  status: number;
  durationMs: number;
};

function setup(level: string) {
  const lines: LogLine[] = [];
  const destination = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(JSON.parse(String(chunk)));
      callback();
    },
  });
  const logger: Logger = pino({ level }, destination);
  const services = mockServices({
    home: { list: vi.fn().mockReturnValue(Effect.succeed([])), trending: vi.fn() },
  });
  const app = createTestApp(services, { middleware: [createRequestLogger(logger)] });
  return { app, lines, logger };
}

describe('request logger', () => {
  it('logs method, path, status and duration for each request', async () => {
    const { app, lines } = setup('info');
    await app.request('/health');
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line.method).toBe('GET');
    expect(line.path).toBe('/health');
    expect(line.status).toBe(200);
    expect(line.durationMs).toBeTypeOf('number');
  });
  it('stays silent when the level suppresses info', async () => {
    const { app, lines } = setup('silent');
    await app.request('/health');
    expect(lines).toHaveLength(0);
  });
});

it('sends structured Effect log annotations through the host logger at the correct level', async () => {
  const { lines, logger } = setup('warn');
  await Effect.runPromise(
    Effect.logInfo('Filter this message').pipe(
      Effect.andThen(Effect.logError('Title write-through failed')),
      Effect.annotateLogs({ resourceType: 'movie', resourceId: 42 }),
      Effect.provide(effectLoggerLayer(logger)),
    ),
  );

  expect(lines).toEqual([
    expect.objectContaining({
      level: 50,
      msg: 'Title write-through failed',
      resourceType: 'movie',
      resourceId: 42,
    }),
  ]);
});
