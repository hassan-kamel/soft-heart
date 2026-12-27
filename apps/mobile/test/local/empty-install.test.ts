import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isEmptyInstall } from '../../lib/local/backup';
import { patchDayItems } from '../../lib/local/days';
import { makeCtx } from '../helpers/ctx';

test('isEmptyInstall is true on a fresh database and false after one save', async () => {
  const ctx = await makeCtx('2026-12-21T10:00:00Z');
  assert.equal(await isEmptyInstall(ctx), true);
  await patchDayItems(ctx, '2026-12-21', { fard: { fajr: 'alone' } });
  assert.equal(await isEmptyInstall(ctx), false);
});

test('answering the questions alone still counts as nothing logged', async () => {
  const ctx = await makeCtx('2026-12-27T10:00:00Z');
  await ctx.db.run(
    `INSERT INTO qada_plan (id, gender, age, puberty_age, committed_months,
      prayers_before, estimate, pace, start_date, created_at, updated_at)
     VALUES (1, 'man', 28, 14, 36, 2, 12045, 5, '2026-12-27', 'now', 'now')`,
  );
  assert.equal(await isEmptyInstall(ctx), true);
});
