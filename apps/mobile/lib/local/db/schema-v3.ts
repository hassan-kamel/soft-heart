/**
 * Schema v3 adds one correction for each prayer to the make-up plan. They
 * start at 0, so a plan from version 2 reads as an even split.
 */
export const SCHEMA_V3 = `
ALTER TABLE qada_plan ADD COLUMN fix_fajr INTEGER NOT NULL DEFAULT 0;
ALTER TABLE qada_plan ADD COLUMN fix_dhuhr INTEGER NOT NULL DEFAULT 0;
ALTER TABLE qada_plan ADD COLUMN fix_asr INTEGER NOT NULL DEFAULT 0;
ALTER TABLE qada_plan ADD COLUMN fix_maghrib INTEGER NOT NULL DEFAULT 0;
ALTER TABLE qada_plan ADD COLUMN fix_isha INTEGER NOT NULL DEFAULT 0;
`;
