import { Effect } from 'effect';
import { describe, expect, it } from 'vite-plus/test';

import { fulfilledValues } from './settled';

describe('fulfilledValues', () => {
  it('keeps resolved results in input order and drops rejections', async () => {
    const result = await Effect.runPromise(
      fulfilledValues([1, 2, 3], (value) => {
        if (value === 2) {
          return Effect.fail(new Error('gone'));
        }
        return Effect.succeed(value * 10);
      }),
    );

    expect(result).toEqual([10, 30]);
  });

  it('returns an empty array for no items', async () => {
    await expect(Effect.runPromise(fulfilledValues([], Effect.succeed))).resolves.toEqual([]);
  });
});
