import { SCHEMA_V1 } from './schema-v1';
import { SCHEMA_V2 } from './schema-v2';
import { SCHEMA_V3 } from './schema-v3';
import type { SqlDb } from './types';

export const SCHEMA_VERSION = 3;

export type V1TableName =
  | 'profile'
  | 'days'
  | 'day_items'
  | 'transcripts'
  | 'journey_progress'
  | 'xp_ledger'
  | 'excused_days'
  | 'streak_freezes'
  | 'user_quests'
  | 'user_badges'
  | 'prayer_exemptions';

/** Every v1 table, parents before children. */
export const V1_TABLES: readonly V1TableName[] = [
  'profile',
  'days',
  'day_items',
  'transcripts',
  'journey_progress',
  'xp_ledger',
  'excused_days',
  'streak_freezes',
  'user_quests',
  'user_badges',
  'prayer_exemptions',
];

export type TableName = V1TableName | 'qada_plan';

/** Every table of this version, parents before children. */
export const ALL_TABLES: readonly TableName[] = [...V1_TABLES, 'qada_plan'];

/**
 * Brings the database up to SCHEMA_VERSION; safe to call on every open.
 *
 * Migrations only add: new tables, new columns with defaults, new indexes.
 * Never drop, rename or rewrite rows. An update must keep every prayer,
 * score, streak and badge the person has; test/local/update-safety.test.ts
 * holds that line.
 */
export async function migrate(db: SqlDb): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON');
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > SCHEMA_VERSION) {
    throw new Error(
      `database schema ${current} is newer than this app (${SCHEMA_VERSION})`,
    );
  }
  if (current < 1) {
    await db.transaction(async (tx) => {
      await tx.exec(SCHEMA_V1);
      await tx.exec('PRAGMA user_version = 1');
    });
  }
  if (current < 2) {
    await db.transaction(async (tx) => {
      await tx.exec(SCHEMA_V2);
      await tx.exec('PRAGMA user_version = 2');
    });
  }
  if (current < 3) {
    await db.transaction(async (tx) => {
      await tx.exec(SCHEMA_V3);
      await tx.exec('PRAGMA user_version = 3');
    });
  }
}
