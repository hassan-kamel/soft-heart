import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALL_TABLES,
  migrate,
  SCHEMA_VERSION,
} from '../../lib/local/db/migrations';
import { openNodeDb } from '../helpers/node-db';

test('migrate creates every table', async () => {
  const db = openNodeDb();
  await migrate(db);
  const rows = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  );
  assert.deepEqual(rows.map((r) => r.name).sort(), [
    'day_items',
    'days',
    'excused_days',
    'journey_progress',
    'prayer_exemptions',
    'profile',
    'qada_plan',
    'streak_freezes',
    'transcripts',
    'user_badges',
    'user_quests',
    'xp_ledger',
  ]);
  assert.deepEqual([...ALL_TABLES].sort(), rows.map((r) => r.name).sort());
});

test('migrate is idempotent', async () => {
  const db = openNodeDb();
  await migrate(db);
  await migrate(db);
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  assert.equal(row?.user_version, SCHEMA_VERSION);
  assert.equal(SCHEMA_VERSION, 3);
});

test('transaction rolls back on throw', async () => {
  const db = openNodeDb();
  await migrate(db);
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.run(
        "INSERT INTO excused_days (id, kind, start_date, end_date, created_at) VALUES ('a', 'travel', '2026-01-01', '2026-01-02', '2026-01-01T00:00:00Z')",
      );
      throw new Error('boom');
    }),
    /boom/,
  );
  const row = await db.get<{ n: number }>(
    'SELECT count(*) AS n FROM excused_days',
  );
  assert.equal(row?.n, 0);
});

test('the plan table holds one plan with sensible values', async () => {
  const db = openNodeDb();
  await migrate(db);
  const insert = (id: number, gender: string, pace: number | null) =>
    db.run(
      `INSERT INTO qada_plan (id, gender, age, puberty_age, committed_months,
        prayers_before, estimate, pace, start_date, created_at, updated_at)
       VALUES (?, ?, 28, 14, 36, 2, 12045, ?, '2026-12-27', 'now', 'now')`,
      [id, gender, pace],
    );
  await assert.rejects(insert(1, 'other', 5));
  await assert.rejects(insert(1, 'man', 21));
  await insert(1, 'man', null);
  await assert.rejects(insert(2, 'man', 5));
});
