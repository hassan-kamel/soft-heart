import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { watchBuild } from '../scripts/retry-ios-build.mjs';

const run = (attempt, status, conclusion = null) => ({
  id: 7,
  run_attempt: attempt,
  status,
  conclusion,
});

/** Plays back one answer per poll; an Error in the list is thrown. */
function fakeGitHub(answers) {
  const reruns = [];
  const queue = [...answers];
  return {
    reruns,
    options: {
      latestRun: async () => {
        assert.ok(queue.length > 0, 'polled more often than expected');
        const next = queue.shift();
        if (next instanceof Error) throw next;
        return next;
      },
      rerun: async (id) => reruns.push(id),
      wait: async () => {},
      log: () => {},
    },
  };
}

test('leaves a build that passes alone', async () => {
  const gh = fakeGitHub([
    undefined,
    run(1, 'queued'),
    run(1, 'in_progress'),
    run(1, 'completed', 'success'),
  ]);
  assert.equal(await watchBuild(gh.options), 'success');
  assert.deepEqual(gh.reruns, []);
});

test('reruns a failed build once per attempt', async () => {
  const gh = fakeGitHub([
    run(1, 'completed', 'failure'),
    // GitHub can still answer with the old attempt right after a rerun.
    run(1, 'completed', 'failure'),
    run(2, 'queued'),
    run(2, 'completed', 'success'),
  ]);
  assert.equal(await watchBuild(gh.options), 'success');
  assert.deepEqual(gh.reruns, [7]);
});

test('gives up after three attempts', async () => {
  const gh = fakeGitHub([
    run(1, 'completed', 'failure'),
    run(2, 'completed', 'timed_out'),
    run(3, 'completed', 'failure'),
  ]);
  assert.equal(await watchBuild(gh.options), 'failure');
  assert.deepEqual(gh.reruns, [7, 7]);
});

test('does not restart a build someone cancelled', async () => {
  const gh = fakeGitHub([run(1, 'completed', 'cancelled')]);
  assert.equal(await watchBuild(gh.options), 'cancelled');
  assert.deepEqual(gh.reruns, []);
});

test('keeps watching when GitHub does not answer for a moment', async () => {
  const gh = fakeGitHub([
    new Error('i/o timeout'),
    run(1, 'in_progress'),
    new Error('i/o timeout'),
    run(1, 'completed', 'success'),
  ]);
  assert.equal(await watchBuild(gh.options), 'success');
});

test('asks again when the rerun request fails', async () => {
  const gh = fakeGitHub([
    run(1, 'completed', 'failure'),
    run(1, 'completed', 'failure'),
    run(2, 'completed', 'success'),
  ]);
  let calls = 0;
  const rerun = async () => {
    calls += 1;
    if (calls === 1) throw new Error('i/o timeout');
  };
  assert.equal(await watchBuild({ ...gh.options, rerun }), 'success');
  assert.equal(calls, 2);
});

test('stops when every rerun request fails', async () => {
  const gh = fakeGitHub(Array(10).fill(run(1, 'completed', 'failure')));
  const rerun = async () => {
    throw new Error('not allowed');
  };
  await assert.rejects(watchBuild({ ...gh.options, rerun }), /not allowed/);
});

test('stops when the build never shows up', async () => {
  const gh = fakeGitHub(Array(10).fill(undefined));
  await assert.rejects(watchBuild(gh.options), /no iPhone build/i);
});

test('stops when GitHub keeps failing', async () => {
  const gh = fakeGitHub(Array(10).fill(new Error('i/o timeout')));
  await assert.rejects(watchBuild(gh.options), /i\/o timeout/);
});

test('every release starts the watcher on its own tag', () => {
  const workflow = (name) =>
    readFileSync(
      new URL(`../.github/workflows/${name}`, import.meta.url),
      'utf8',
    );
  assert.match(
    workflow('release.yml'),
    /gh workflow run ios-release-retry\.yml --ref "\$VERSION"/,
  );
  const retry = workflow('ios-release-retry.yml');
  assert.match(retry, /workflow_dispatch:/);
  assert.match(retry, /actions: write/);
  assert.match(retry, /node scripts\/retry-ios-build\.mjs "\$GITHUB_REF_NAME"/);
});
