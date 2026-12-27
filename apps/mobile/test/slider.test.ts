import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sliderPercent, sliderValue, touchMove } from '../lib/slider';

test('a touch maps to a whole number from the reading side', () => {
  const range = { width: 200, min: 0, max: 10 };
  assert.equal(sliderValue({ ...range, x: 40, rtl: false }), 2);
  assert.equal(sliderValue({ ...range, x: 40, rtl: true }), 8);
  assert.equal(sliderValue({ ...range, x: -30, rtl: false }), 0);
  assert.equal(sliderValue({ ...range, x: 400, rtl: false }), 10);
});

test('a slider that is not laid out or has no room stays at its start', () => {
  assert.equal(sliderValue({ x: 5, width: 0, min: 7, max: 100, rtl: true }), 7);
  assert.equal(sliderPercent(0, 0, 0), 0);
  assert.equal(sliderPercent(5, 0, 10), 50);
});

test('scrolling over a slider is not sliding it', () => {
  assert.equal(touchMove(3, -4), 'still');
  assert.equal(touchMove(20, 5), 'slide');
  assert.equal(touchMove(-20, 5), 'slide');
  assert.equal(touchMove(12, 30), 'scroll');
  assert.equal(touchMove(0, -30), 'scroll');
});
