/**
 * Schema v2 adds the make-up plan: one row with the answers to the first
 * questions, the estimate and the chosen pace. What is left is not stored;
 * it is always computed from the logged days (see ../qada-plan.ts).
 */
export const SCHEMA_V2 = `
CREATE TABLE qada_plan (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  gender TEXT NOT NULL CHECK (gender IN ('man', 'woman')),
  age INTEGER NOT NULL,
  puberty_age INTEGER NOT NULL,
  committed_months INTEGER NOT NULL,
  prayers_before INTEGER NOT NULL CHECK (prayers_before BETWEEN 0 AND 5),
  estimate INTEGER NOT NULL CHECK (estimate >= 0),
  adjustment INTEGER NOT NULL DEFAULT 0,
  pace INTEGER CHECK (pace BETWEEN 1 AND 20),
  start_date TEXT NOT NULL,
  finished_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;
