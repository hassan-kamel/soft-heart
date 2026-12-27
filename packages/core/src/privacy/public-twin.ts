import { computeScore } from '../scoring/compute-score.js';
import type { DayItems, ScoreCtx } from '../scoring/config.js';

/**
 * The public twin of an exempt (haid/nifas) day: the same logged acts, with
 * all five fard prayed on time, where each earns full points. Non-owner reads
 * must score exempt days as this twin, so no public number dips across an
 * exemption window.
 */
export function publicTwinItems(
  items: DayItems,
  jamaahExpected: boolean,
): DayItems {
  const status = jamaahExpected ? 'jamaah' : 'alone';
  return {
    ...items,
    fard: {
      fajr: status,
      dhuhr: status,
      asr: status,
      maghrib: status,
      isha: status,
    },
  };
}

/**
 * Display percent for an exempt day on non-owner reads. The owner path skips
 * fard on exempt days, so the stored percent is lower than the twin's.
 * `ctx` is the owner's context for that day; exemption is dropped here.
 */
export function publicTwinDisplayPercent(
  items: DayItems,
  ctx: ScoreCtx,
): number {
  return computeScore(publicTwinItems(items, ctx.jamaahExpected), {
    ...ctx,
    exemptionActive: false,
  }).percent;
}
