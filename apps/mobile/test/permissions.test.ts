import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8');

test('the app never asks for the microphone', () => {
  assert.doesNotMatch(read('../app.json'), /RECORD_AUDIO|microphone|speech/i);
  assert.doesNotMatch(read('../package.json'), /speech/i);
});
