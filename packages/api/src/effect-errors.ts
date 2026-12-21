import { Effect, Schema } from 'effect';

export class OperationError extends Schema.TaggedError<OperationError>()('OperationError', {
  cause: Schema.Defect(),
}) {
  override get message() {
    if (this.cause instanceof Error) {
      return this.cause.message;
    }
    return typeof this.cause === 'string' ? this.cause : 'Operation failed';
  }
}

export class NotFound extends Schema.TaggedError<NotFound>()('NotFound', {
  publicMessage: Schema.optionalKey(Schema.String),
}) {}

export class Conflict extends Schema.TaggedError<Conflict>()('Conflict', {}) {}

export type ApiFailure = OperationError | NotFound | Conflict;

export function fromPromise<A>(run: (signal: AbortSignal) => PromiseLike<A>) {
  return Effect.tryPromise({ try: run, catch: (cause) => new OperationError({ cause }) });
}

export function fromSync<A>(run: () => A) {
  return Effect.try({ try: run, catch: (cause) => new OperationError({ cause }) });
}
