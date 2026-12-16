#!/usr/bin/env vpx

/**
 * Downloads IMDb's daily ratings dataset and upserts it into the
 * imdb_ratings table.
 *
 * Usage:
 *   pnpm ingest:imdb
 *
 * Runs daily through the daily-maintenance Railway cron service.
 *
 * Data: https://developer.imdb.com/non-commercial-datasets/ — licensed for
 * personal, non-commercial use only.
 */

import { Readable, Transform, type TransformCallback } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { createGunzip } from 'node:zlib';

import {
  deleteStaleRatings,
  parseRatingRecord,
  upsertRatingsBatch,
  type ImdbRatingRow,
} from '@movies/db/imdb-ingest';
import { parse } from 'csv-parse';

import { connectForCron } from './cron-db';
import { describeError } from './describe-error';
import { env } from './env';

const DATASET_URL = 'https://datasets.imdbws.com/title.ratings.tsv.gz';
const BATCH_SIZE = 5_000;
const PROGRESS_INTERVAL = 250_000;
const DOWNLOAD_TIMEOUT_MS = 10 * 60 * 1000;

function logProgress(total: number) {
  if (total % PROGRESS_INTERVAL === 0) {
    console.log(`   • ${total.toLocaleString('en-US')} ratings upserted`);
  }
}

function createRatingTransform(db: Awaited<ReturnType<typeof connectForCron>>) {
  let batch: ImdbRatingRow[] = [];
  let total = 0;

  async function flushBatch(callback: TransformCallback) {
    try {
      if (batch.length > 0) {
        await upsertRatingsBatch(db, batch);
        total += batch.length;
        batch = [];
      }
      callback();
    } catch (error) {
      callback(error instanceof Error ? error : new Error(String(error)));
    }
  }

  return new Transform({
    objectMode: true,
    async transform(record: Record<string, string>, _encoding, callback) {
      const row = parseRatingRecord(record);
      if (!row) {
        callback();
        return;
      }

      batch.push(row);

      if (batch.length >= BATCH_SIZE) {
        logProgress(total);
        await flushBatch(callback);
        return;
      }

      callback();
    },
    async flush(callback) {
      await flushBatch(callback);
      console.log(`✅ Done: ${total.toLocaleString('en-US')} ratings upserted`);
    },
  });
}

async function main() {
  // Preview databases can be asleep when the scheduled job wakes them.
  // Connect before downloading the dataset so the first insert is not the wake-up query.
  const db = await connectForCron(env.DATABASE_URL, 1);
  try {
    await ingestRatings(db);
  } finally {
    await db.$client.end();
  }
}

async function ingestRatings(db: Awaited<ReturnType<typeof connectForCron>>) {
  console.log(`📥 Downloading ${DATASET_URL}...`);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);

  try {
    const response = await fetch(DATASET_URL, { signal: controller.signal });
    if (!response.ok || !response.body) {
      throw new Error(
        `Failed downloading ${DATASET_URL}: ${response.status} ${response.statusText}`,
      );
    }

    const nodeStream = Readable.fromWeb(response.body as NodeReadableStream<Uint8Array>);
    const gunzipped = nodeStream.pipe(createGunzip());

    const parser = parse({
      delimiter: '\t',
      columns: true,
      relax_column_count: true,
      skip_empty_lines: true,
      trim: true,
    });

    await pipeline(gunzipped, parser, createRatingTransform(db));
  } finally {
    clearTimeout(timeout);
  }

  const stale = await deleteStaleRatings(db);
  if (stale > 0) {
    console.log(`🧹 Pruned ${stale.toLocaleString('en-US')} ratings gone from the dataset`);
  }
}

main().catch((error) => {
  // Drizzle's wrapper may contain thousands of bound values; log the underlying
  // driver failure instead of truncating the useful reason in a huge SQL batch.
  const reason = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  console.error('❌ Error:', describeError(reason));
  process.exitCode = 1;
});
