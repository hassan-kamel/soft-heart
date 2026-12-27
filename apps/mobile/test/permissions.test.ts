import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8');

test('the app never asks for the microphone', () => {
  assert.doesNotMatch(read('../app.json'), /RECORD_AUDIO|microphone|speech/i);
  assert.doesNotMatch(read('../package.json'), /speech/i);
});

test('the Android app does not ask for permissions it never uses', () => {
  const { expo } = JSON.parse(read('../app.json')) as {
    expo: { android: { blockedPermissions?: string[] } };
  };
  // Packages add these on their own. An app that can draw over other apps,
  // read files or use the fingerprint looks harmful when it is installed.
  assert.deepEqual(expo.android.blockedPermissions, [
    // Only React Native's debug overlay draws over other apps.
    'android.permission.SYSTEM_ALERT_WINDOW',
    // Backups go through the phone's own file and folder pickers.
    'android.permission.READ_EXTERNAL_STORAGE',
    'android.permission.WRITE_EXTERNAL_STORAGE',
    // Nothing is saved behind a fingerprint.
    'android.permission.USE_BIOMETRIC',
    'android.permission.USE_FINGERPRINT',
  ]);
});

test('no saved value asks for a fingerprint, which the app may not use', () => {
  const lib = fileURLToPath(new URL('../lib/', import.meta.url));
  const hits = readdirSync(lib, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name))
    .filter((name) =>
      /requireAuthentication/.test(readFileSync(join(lib, name), 'utf8')),
    );
  assert.deepEqual(hits, []);
});
