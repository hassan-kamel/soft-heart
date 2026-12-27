import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Apps built with Xcode 27 stop at launch on iOS 27 unless they open their
// window through a scene. Expo 57 only does that when it is asked to, so this
// reads the Info.plist that the iPhone build would really get.
test('the iPhone app opens its window through a scene', () => {
  const out = execFileSync(
    'npx',
    ['expo', 'config', '--type', 'introspect', '--json'],
    {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      encoding: 'utf8',
      env: { ...process.env, EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1' },
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  );
  const config = JSON.parse(out) as {
    ios: { infoPlist: Record<string, unknown> };
  };
  assert.deepEqual(config.ios.infoPlist.UIApplicationSceneManifest, {
    UIApplicationSupportsMultipleScenes: false,
    UISceneConfigurations: {
      UIWindowSceneSessionRoleApplication: [
        {
          UISceneConfigurationName: 'Default Configuration',
          UISceneDelegateClassName: 'EXExpoAppSceneDelegate',
        },
      ],
    },
  });
});
