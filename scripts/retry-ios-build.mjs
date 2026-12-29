/**
 * Watch the iOS IPA build of one release tag and rerun it when it fails, up to
 * three attempts in all. GitHub sometimes has no free macOS runner and fails
 * the build after 15 minutes without starting it.
 * Used by .github/workflows/ios-release-retry.yml.
 *
 * Usage: node scripts/retry-ios-build.mjs v1.2.3
 */
import { execFile } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const MAX_ATTEMPTS = 3;
/** Polls in a row that may fail or find no build before giving up. */
const MAX_MISSES = 10;
const POLL_MS = 60_000;

/**
 * Resolves with the build's final conclusion. A build someone cancelled is
 * left alone: GitHub gives the run `failure`, not `cancelled`, when no runner
 * was free, even though its job says `cancelled`.
 */
export async function watchBuild({ latestRun, rerun, wait, log }) {
  let misses = 0;
  let handledAttempt = 0;
  for (;;) {
    try {
      const run = await latestRun();
      if (!run) throw new Error('Found no iPhone build for this tag.');
      const { id, run_attempt: attempt, status, conclusion } = run;
      if (status === 'completed' && attempt > handledAttempt) {
        log(`Attempt ${attempt} ended: ${conclusion}`);
        const done = conclusion === 'success' || conclusion === 'cancelled';
        if (done || attempt >= MAX_ATTEMPTS) return conclusion;
        await rerun(id);
        handledAttempt = attempt;
        log(`Started attempt ${attempt + 1} of ${MAX_ATTEMPTS}`);
      }
      misses = 0;
    } catch (error) {
      misses += 1;
      if (misses >= MAX_MISSES) throw error;
    }
    await wait();
  }
}

async function main() {
  const tag = process.argv[2];
  const repo = process.env.GITHUB_REPOSITORY;
  if (!tag || !repo) {
    throw new Error('Pass a tag and set GITHUB_REPOSITORY.');
  }
  const gh = async (...args) =>
    (await promisify(execFile)('gh', args, { timeout: 60_000 })).stdout;
  const runs = `repos/${repo}/actions/workflows/ios-release.yml/runs`;

  const conclusion = await watchBuild({
    latestRun: async () =>
      JSON.parse(
        await gh('api', `${runs}?branch=${encodeURIComponent(tag)}&per_page=1`),
      ).workflow_runs[0],
    rerun: (id) => gh('run', 'rerun', String(id), '--failed', '--repo', repo),
    wait: () => sleep(POLL_MS),
    log: console.log,
  });
  if (conclusion !== 'success' && conclusion !== 'cancelled') {
    console.log(
      `::error::The iPhone build for ${tag} failed ${MAX_ATTEMPTS} times.`,
    );
    process.exitCode = 1;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
