/**
 * Draws the app icon and splash pictures into assets/brand from the leaf in
 * lib/leaf.ts. Run it after changing the leaf or `brand-art.ts`:
 *
 *     npm run brand:images -w @good-heart/mobile
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { BRAND_IMAGES, render } from './brand-art';

const folder = new URL('../assets/brand/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const name of Object.keys(BRAND_IMAGES) as (keyof typeof BRAND_IMAGES)[]) {
  const png = render(name).asPng();
  writeFileSync(new URL(name, folder), png);
  console.log(`${name} ${Math.round(png.length / 1024)} KB`);
}
