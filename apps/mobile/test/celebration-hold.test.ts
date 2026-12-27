import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import {
  AFTER_CLOSE_MS,
  celebrationsHeld,
  holdCelebrations,
  onHoldChange,
} from '../lib/celebration-hold';

test('a celebration waits until the open sheet has gone', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  let changes = 0;
  const stop = onHoldChange(() => changes++);
  assert.equal(celebrationsHeld(), false);
  const release = holdCelebrations();
  assert.equal(celebrationsHeld(), true);
  release();
  // Still sliding away: the phone would refuse to open another pop-up.
  mock.timers.tick(AFTER_CLOSE_MS - 1);
  assert.equal(celebrationsHeld(), true);
  mock.timers.tick(1);
  assert.equal(celebrationsHeld(), false);
  assert.equal(changes, 2);
  stop();
  mock.timers.reset();
});

test('closing one sheet does not release another', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const first = holdCelebrations();
  const second = holdCelebrations();
  first();
  first();
  mock.timers.tick(AFTER_CLOSE_MS);
  assert.equal(celebrationsHeld(), true);
  second();
  mock.timers.tick(AFTER_CLOSE_MS);
  assert.equal(celebrationsHeld(), false);
  mock.timers.reset();
});
