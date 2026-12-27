import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  exportBackup,
  importBackup,
  parseBackup,
  type Backup,
} from '../../lib/local/backup';
import { patchDayItems } from '../../lib/local/days';
import { ALL_TABLES } from '../../lib/local/db/migrations';
import { defaultDayWriteHooks } from '../../lib/local/hooks';
import { makeCtx, type TestCtx } from '../helpers/ctx';

async function seed(ctx: TestCtx) {
  await patchDayItems(
    ctx,
    '2026-12-04',
    { fard: { fajr: 'jamaah', dhuhr: 'alone' }, quran: { pages: 3 } },
    defaultDayWriteHooks,
  );
  await ctx.db.run(
    "INSERT INTO prayer_exemptions (id, kind, start_date, end_date, created_at) VALUES ('ex1', 'haid', '2026-11-20', '2026-11-26', '2026-11-20T08:00:00Z')",
  );
}

async function seedPlan(ctx: TestCtx) {
  await ctx.db.run(
    `INSERT INTO qada_plan (id, gender, age, puberty_age, committed_months,
      prayers_before, estimate, pace, start_date, created_at, updated_at)
     VALUES (1, 'man', 28, 14, 36, 2, 12045, 5, '2026-12-04',
      '2026-12-04T10:00:00Z', '2026-12-04T10:00:00Z')`,
  );
}

/** A backup as version 1 of the schema wrote it: no plan table. */
function asV1(backup: Backup): string {
  const tables: Record<string, unknown> = { ...backup.tables };
  delete tables.qada_plan;
  return JSON.stringify({ ...backup, schemaVersion: 1, tables });
}

async function dump(ctx: TestCtx) {
  const out: Record<string, unknown[]> = {};
  for (const table of ALL_TABLES) {
    out[table] = await ctx.db.all(`SELECT * FROM ${table} ORDER BY 1`);
  }
  return out;
}

test('export then import into an empty db reproduces every table', async () => {
  const source = await makeCtx();
  await seed(source);
  const backup = await exportBackup(source);
  assert.equal(backup.format, 'qalb-saleem-backup');
  assert.equal(backup.formatVersion, 1);
  assert.equal(backup.schemaVersion, 3);

  const parsed = parseBackup(JSON.stringify(backup));
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.summary, {
    firstDate: '2026-12-04',
    lastDate: '2026-12-04',
    dayCount: 1,
  });

  const target = await makeCtx();
  await importBackup(target, parsed.backup);
  assert.deepEqual(await dump(target), await dump(source));
});

test('export includes prayer_exemptions', async () => {
  const ctx = await makeCtx();
  await seed(ctx);
  const backup = await exportBackup(ctx);
  assert.equal(backup.tables.prayer_exemptions.length, 1);
  assert.equal(backup.tables.prayer_exemptions[0]?.kind, 'haid');
});

test('parseBackup rejects invalid JSON', () => {
  assert.deepEqual(parseBackup('{not json'), {
    ok: false,
    reason: 'invalid_json',
  });
});

test('parseBackup rejects the wrong format', () => {
  const r = parseBackup(
    JSON.stringify({ format: 'something-else', formatVersion: 1 }),
  );
  assert.deepEqual(r, { ok: false, reason: 'wrong_format' });
});

test('parseBackup rejects schemaVersion 4', async () => {
  const backup = await exportBackup(await makeCtx());
  const r = parseBackup(JSON.stringify({ ...backup, schemaVersion: 4 }));
  assert.deepEqual(r, { ok: false, reason: 'newer_schema' });
});

test('parseBackup rejects missing tables', async () => {
  const backup = await exportBackup(await makeCtx());
  const tables: Record<string, unknown> = { ...backup.tables };
  delete tables.days;
  const r = parseBackup(JSON.stringify({ ...backup, tables }));
  assert.deepEqual(r, { ok: false, reason: 'invalid_shape' });
});

test('import failure mid-way leaves the old data', async () => {
  const ctx = await makeCtx();
  await seed(ctx);
  const before = await dump(ctx);

  const other = await makeCtx();
  await seed(other);
  const backup: Backup = await exportBackup(other);
  // A day_items row pointing at a day that does not exist breaks the foreign key.
  backup.tables.day_items.push({
    ...backup.tables.day_items[0]!,
    id: 'orphan',
    day_id: 'no-such-day',
  });
  await assert.rejects(importBackup(ctx, backup));
  assert.deepEqual(await dump(ctx), before);
});

async function brokenBackup(edit: (b: Backup) => void): Promise<string> {
  const ctx = await makeCtx();
  await seed(ctx);
  const backup = await exportBackup(ctx);
  edit(backup);
  return JSON.stringify(backup);
}

test('parseBackup rejects an outcome that is not JSON', async () => {
  const json = await brokenBackup((b) => {
    b.tables.day_items[0]!.outcome = '{oops';
  });
  assert.deepEqual(parseBackup(json), { ok: false, reason: 'invalid_shape' });
});

test('parseBackup rejects a date the app cannot read', async () => {
  const json = await brokenBackup((b) => {
    b.tables.days[0]!.date = '2026-1-1';
  });
  assert.deepEqual(parseBackup(json), { ok: false, reason: 'invalid_shape' });
});

test('parseBackup rejects an unknown time zone', async () => {
  const json = await brokenBackup((b) => {
    b.tables.profile[0]!.time_zone = 'Mars/Base';
  });
  assert.deepEqual(parseBackup(json), { ok: false, reason: 'invalid_shape' });
});

test('parseBackup rejects two profiles', async () => {
  const json = await brokenBackup((b) => {
    b.tables.profile.push({ ...b.tables.profile[0]!, id: 2 });
  });
  assert.deepEqual(parseBackup(json), { ok: false, reason: 'invalid_shape' });
});

test('a version 1 backup restores with no plan', async () => {
  const source = await makeCtx();
  await seed(source);
  const parsed = parseBackup(asV1(await exportBackup(source)));
  assert.ok(parsed.ok);
  const target = await makeCtx();
  await importBackup(target, parsed.backup);
  assert.deepEqual(await dump(target), await dump(source));
  assert.deepEqual(await target.db.all('SELECT * FROM qada_plan'), []);
});

test('a version 1 backup clears a plan already on the phone', async () => {
  const source = await makeCtx();
  await seed(source);
  const parsed = parseBackup(asV1(await exportBackup(source)));
  assert.ok(parsed.ok);
  const target = await makeCtx();
  await seedPlan(target);
  await importBackup(target, parsed.backup);
  assert.deepEqual(await target.db.all('SELECT * FROM qada_plan'), []);
});

const CORRECTIONS = [
  'fix_fajr',
  'fix_dhuhr',
  'fix_asr',
  'fix_maghrib',
  'fix_isha',
];

test('a version 2 backup brings its plan back', async () => {
  const source = await makeCtx();
  await seed(source);
  await seedPlan(source);
  const backup = await exportBackup(source);
  for (const column of CORRECTIONS) delete backup.tables.qada_plan[0]![column];
  const parsed = parseBackup(JSON.stringify({ ...backup, schemaVersion: 2 }));
  assert.ok(parsed.ok);
  const target = await makeCtx();
  await importBackup(target, parsed.backup);
  const rows = await target.db.all<Record<string, unknown>>(
    'SELECT * FROM qada_plan',
  );
  assert.equal(rows.length, 1);
  assert.deepEqual(rows, await source.db.all('SELECT * FROM qada_plan'));
  for (const column of CORRECTIONS) assert.equal(rows[0]?.[column], 0);
});

test('a version 3 backup comes back identical', async () => {
  const source = await makeCtx();
  await seed(source);
  await seedPlan(source);
  await source.db.run('UPDATE qada_plan SET fix_fajr = 7, fix_isha = -3');
  await patchDayItems(
    source,
    '2026-12-04',
    { qada: { 'dhuhr.fajr': 2, 'extra.isha': 1 } },
    defaultDayWriteHooks,
  );
  const parsed = parseBackup(JSON.stringify(await exportBackup(source)));
  assert.ok(parsed.ok);
  const target = await makeCtx();
  await importBackup(target, parsed.backup);
  assert.deepEqual(await dump(target), await dump(source));
});

test('a version 2 file without its plan table is refused', async () => {
  const json = await brokenBackup((b) => {
    delete (b.tables as Partial<Backup['tables']>).qada_plan;
  });
  assert.deepEqual(parseBackup(json), { ok: false, reason: 'invalid_shape' });
});

test('parseBackup rejects two plans, and a plan date it cannot read', async () => {
  const withPlan = async (edit: (b: Backup) => void) => {
    const ctx = await makeCtx();
    await seedPlan(ctx);
    const backup = await exportBackup(ctx);
    edit(backup);
    return parseBackup(JSON.stringify(backup));
  };
  const refused = { ok: false, reason: 'invalid_shape' };
  assert.deepEqual(
    await withPlan((b) => {
      b.tables.qada_plan.push({ ...b.tables.qada_plan[0]!, id: 2 });
    }),
    refused,
  );
  assert.deepEqual(
    await withPlan((b) => {
      b.tables.qada_plan[0]!.finished_date = '2026-1-1';
    }),
    refused,
  );
});
