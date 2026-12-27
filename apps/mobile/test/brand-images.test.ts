import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { colors } from '@good-heart/design-system';
import {
  BRAND_IMAGES,
  IMAGE_SIZE,
  render,
  renderPng,
} from '../scripts/brand-art';

const { expo } = JSON.parse(
  readFileSync(new URL('../app.json', import.meta.url), 'utf8'),
) as {
  expo: {
    icon?: string;
    plugins: (string | [string, Record<string, unknown>])[];
    ios: { icon?: Record<string, string> };
    android: { adaptiveIcon?: Record<string, string> };
  };
};
const at = (name: string) => `./assets/brand/${name}`;
const file = (name: string) =>
  new URL(`../assets/brand/${name}`, import.meta.url);

/** The four channels (0-255) of one pixel. */
function pixel(pixels: Uint8Array, x: number, y: number) {
  const i = (y * IMAGE_SIZE + x) * 4;
  return [...pixels.subarray(i, i + 4)];
}

test('the app settings use the leaf for the icon and the splash', () => {
  assert.equal(expo.icon, at('icon.png'));
  assert.deepEqual(expo.ios.icon, {
    light: at('icon.png'),
    dark: at('icon-dark.png'),
    tinted: at('icon-tinted.png'),
  });
  assert.deepEqual(expo.android.adaptiveIcon, {
    foregroundImage: at('android-leaf.png'),
    backgroundImage: at('android-tile.png'),
    monochromeImage: at('android-one-color.png'),
  });
  const splash = expo.plugins.find(
    (plugin) => plugin[0] === 'expo-splash-screen',
  );
  assert.deepEqual(splash?.[1], {
    image: at('splash.png'),
    // The app's own background, so nothing jumps when the app opens.
    backgroundColor: colors.background,
    // Android shows only a 192-wide circle of the splash picture.
    imageWidth: 170,
  });
});

for (const name of Object.keys(BRAND_IMAGES) as (keyof typeof BRAND_IMAGES)[]) {
  test(`${name} is saved and matches the leaf in the code`, () => {
    assert.ok(existsSync(file(name)), `${name} is missing`);
    const png = readFileSync(file(name));
    assert.equal(png.readUInt32BE(16), IMAGE_SIZE);
    assert.equal(png.readUInt32BE(20), IMAGE_SIZE);
    const saved = renderPng(png);
    const drawn = render(name).pixels;
    assert.equal(saved.length, drawn.length);
    let off = 0;
    for (let i = 0; i < drawn.length; i += 1) {
      // Machines may round an edge pixel differently, never by this much.
      if (Math.abs(drawn[i]! - saved[i]!) > 12) off += 1;
    }
    assert.ok(off < 200, `${off} values differ: run make-brand-images.ts`);
  });
}

test('the icons that must be solid have no see-through pixel', () => {
  for (const name of [
    'icon.png',
    'icon-tinted.png',
    'android-tile.png',
  ] as const) {
    const { pixels } = render(name);
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] !== 255) assert.fail(`${name} is see-through`);
    }
  }
});

test('the dark iPhone icon leaves its background to the phone', () => {
  assert.equal(pixel(render('icon-dark.png').pixels, 4, 4)[3], 0);
});

test('no phone cuts the Android leaf or the splash leaf', () => {
  const half = IMAGE_SIZE / 2;
  const limits = {
    'android-leaf.png': (IMAGE_SIZE * 33) / 108,
    'android-one-color.png': (IMAGE_SIZE * 33) / 108,
    'splash.png': (half * 192) / 170,
  } as const;
  for (const name of Object.keys(limits) as (keyof typeof limits)[]) {
    const { pixels } = render(name);
    let furthest = 0;
    for (let y = 0; y < IMAGE_SIZE; y += 1) {
      for (let x = 0; x < IMAGE_SIZE; x += 1) {
        if (pixels[(y * IMAGE_SIZE + x) * 4 + 3]! > 0) {
          furthest = Math.max(furthest, Math.hypot(x - half, y - half));
        }
      }
    }
    assert.ok(furthest > 0, `${name} is empty`);
    assert.ok(furthest <= limits[name], `${name} reaches ${furthest}`);
  }
});

test('the one-color leaf keeps its vein as a gap', () => {
  const { pixels } = render('android-one-color.png');
  const seen = new Set<string>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 255) seen.add(pixels.subarray(i, i + 3).join());
  }
  assert.equal(seen.size, 1);
  // The middle of the leaf lies on its main vein.
  assert.equal(pixel(pixels, IMAGE_SIZE / 2, IMAGE_SIZE / 2)[3], 0);
});
