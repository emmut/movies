import 'server-only';
import { Logger as EffectLogger } from 'effect';
import type { MiddlewareHandler } from 'hono';
import { pino, type Logger, type LoggerOptions } from 'pino';

// Structured logger factory. Pretty output is a dev-only transport; production
// stays on newline-delimited JSON. Env wiring lives in index.ts so tests can
// keep injecting their own destination.
export function createLogger(level: LoggerOptions['level'], pretty: boolean): Logger {
  if (!pretty) {
    return pino({ level });
  }
  return pino({
    level,
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        // NB: singleLine + hideObject together make pino-pretty drop newlines
        translateTime: 'HH:MM:ss',
        ignore: 'pid,hostname',
        hideObject: true,
        // Next.js-style request lines: `GET /health 200 in 3ms`; other logs show msg
        messageFormat:
          '{if method}{method} {path} {status} in {durationMs}ms{end}{if msg}{msg}{end}',
      },
    },
  });
}

const pinoLevels = {
  Fatal: 'fatal',
  Error: 'error',
  Warn: 'warn',
  Info: 'info',
  Debug: 'debug',
  Trace: 'trace',
} as const;

export function effectLoggerLayer(logger: Logger) {
  return EffectLogger.layer([
    EffectLogger.make((options) => {
      const { logLevel } = options;
      if (logLevel === 'All' || logLevel === 'None') {
        return;
      }
      const { message, annotations, cause } = EffectLogger.formatStructured.log(options);
      logger[pinoLevels[logLevel]](
        cause ? { ...annotations, cause } : annotations,
        String(message),
      );
    }),
  ]);
}

// Structured request logging. Level lives on the Logger passed in, so this
// module stays env-free and tests can inject a silent or in-memory logger.
export function createRequestLogger(logger: Logger): MiddlewareHandler {
  return async function requestLogger(c, next) {
    const start = performance.now();
    await next();
    logger.info({
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Math.round(performance.now() - start),
    });
  };
}
