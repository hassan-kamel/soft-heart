import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { migrate, V1_TABLES } from '../../lib/local/db/migrations';
import { SCHEMA_V1 } from '../../lib/local/db/schema-v1';
import { SCHEMA_V2 } from '../../lib/local/db/schema-v2';
import type { SqlDb } from '../../lib/local/db/types';
import { openNodeDb } from '../helpers/node-db';

const FIXTURE = readFileSync(
  new URL('../fixtures/v1-full.sql', import.meta.url),
  'utf8',
);

/** A phone that already runs v1 and holds a row in every table. */
async function v1Phone(): Promise<SqlDb> {
  const db = openNodeDb();
  await db.exec(SCHEMA_V1);
  await db.exec(FIXTURE);
  await db.exec('PRAGMA user_version = 1');
  return db;
}

async function snapshot(db: SqlDb) {
  const all: Record<string, unknown[]> = {};
  for (const table of V1_TABLES)
    all[table] = await db.all(`SELECT * FROM ${table} ORDER BY rowid`);
  return all;
}

test('the fixture covers every v1 table', async () => {
  const before = await snapshot(await v1Phone());
  for (const table of V1_TABLES)
    assert.ok((before[table]?.length ?? 0) > 0, `${table} has no row`);
});

test('migrate keeps every row of a v1 database', async () => {
  const db = await v1Phone();
  const before = await snapshot(db);
  await migrate(db);
  assert.deepEqual(await snapshot(db), before);
});

test('opening the app after an update keeps every row it found', async () => {
  const { sealPriorDays } = await import('../../lib/local/days');
  const { syncTimeZone } = await import('../../lib/local/profile');
  const db = await v1Phone();
  const before = await snapshot(db);
  // What local() runs on every open, days after the last use.
  await migrate(db);
  const ctx = {
    db,
    now: () => new Date('2026-12-05T10:00:00Z'),
    deviceTimeZone: () => 'Asia/Riyadh',
  };
  await syncTimeZone(ctx);
  await sealPriorDays(ctx);
  const after = await snapshot(db);
  for (const table of V1_TABLES) {
    const kept = after[table] ?? [];
    for (const row of before[table] ?? [])
      assert.ok(
        kept.some((r) => JSON.stringify(r) === JSON.stringify(row)),
        `${table} lost or rewrote ${JSON.stringify(row)}`,
      );
  }
});

test('version 2 adds an empty plan and touches nothing else', async () => {
  const db = await v1Phone();
  const before = await snapshot(db);
  await migrate(db);
  assert.deepEqual(await snapshot(db), before);
  assert.deepEqual(await db.all('SELECT * FROM qada_plan'), []);
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  assert.equal(row?.user_version, 3);
});

/** A phone on v2, in the middle of a plan and of a day. */
async function v2Phone(): Promise<SqlDb> {
  const db = await v1Phone();
  await db.exec(SCHEMA_V2);
  await db.exec('PRAGMA user_version = 2');
  await db.exec(`
    INSERT INTO qada_plan (id, gender, age, puberty_age, committed_months,
      prayers_before, estimate, adjustment, pace, start_date, created_at, updated_at)
    VALUES (1, 'man', 28, 14, 36, 2, 12045, -45, 5, '2027-01-10',
      '2027-01-10T08:00:00Z', '2027-01-10T08:00:00Z');
    INSERT INTO days (id, date, time_zone, scoring_version, created_at, updated_at)
    VALUES ('q1', '2027-01-10', 'Africa/Cairo', 2, 'now', 'now'),
      ('q2', '2027-01-11', 'Africa/Cairo', 2, 'now', 'now');
    INSERT INTO day_items (id, day_id, act_key, outcome, points, source, created_at, updated_at)
    VALUES ('a', 'q1', 'qada.fajr', '{"count":5}', 0, 'manual', 'now', 'now'),
      ('b', 'q1', 'qada.backlog', '{"count":6}', 0, 'manual', 'now', 'now'),
      ('c', 'q2', 'qada.extra', '{"count":4}', 0, 'manual', 'now', 'now');
  `);
  return db;
}

test('updating keeps the total', async () => {
  const { getQadaPlan } = await import('../../lib/local/qada-plan');
  const db = await v2Phone();
  const before = await snapshot(db);
  const [plan] = await db.all<Record<string, unknown>>(
    'SELECT * FROM qada_plan',
  );
  await migrate(db);
  assert.deepEqual(await snapshot(db), before);
  const [updated] = await db.all<Record<string, unknown>>(
    'SELECT * FROM qada_plan',
  );
  assert.deepEqual(
    { ...updated },
    {
      ...plan,
      fix_fajr: 0,
      fix_dhuhr: 0,
      fix_asr: 0,
      fix_maghrib: 0,
      fix_isha: 0,
    },
  );
  const now = await getQadaPlan({
    db,
    now: () => new Date('2027-01-11T10:00:00Z'),
    deviceTimeZone: () => 'Africa/Cairo',
  });
  assert.equal(now?.remaining, 12_045 - 45 - 15);
  assert.equal(now?.madeUpToday, 4);
  // 2,400 each; 5 were with الفجر, and the 10 without a prayer are shared.
  assert.deepEqual(
    Object.values(now?.byPrayer ?? {}).map((n) => n.left),
    [2393, 2398, 2398, 2398, 2398],
  );
});
