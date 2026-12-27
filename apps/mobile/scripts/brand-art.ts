import { colors } from '@good-heart/design-system';
import { Resvg } from '@resvg/resvg-js';
import { LEAF_PATH, VEIN_PATH } from '../lib/leaf';

/** Every picture is a square of this many pixels. */
export const IMAGE_SIZE = 1024;

const GREEN = [colors.leafDeep, colors.leafBright, colors.gold] as const;
// The phone tints this one itself, so it is grey on black.
const GREY = ['#B4B4B4', '#DCDCDC', '#FFFFFF'] as const;

const TILE = `
  <linearGradient id="tile" x1="0" y1="0" x2="0.35" y2="1">
    <stop offset="0" stop-color="#DCFCE7"/>
    <stop offset="1" stop-color="#F7FEF9"/>
  </linearGradient>`;
const TILE_FILL = '<rect width="24" height="24" fill="url(#tile)"/>';

function leafFill([from, middle, to]: readonly [string, string, string]) {
  return `
  <linearGradient id="leaf" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0" stop-color="${from}"/>
    <stop offset="0.55" stop-color="${middle}"/>
    <stop offset="1" stop-color="${to}"/>
  </linearGradient>`;
}

const vein = (color: string) =>
  `<path d="${VEIN_PATH}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>`;

/** The leaf tilted as in the app, `scale` of the picture wide, centered. */
function leaf(scale: number, veinColor: string) {
  return placed(
    scale,
    `<path d="${LEAF_PATH}" fill="url(#leaf)"/>${vein(veinColor)}`,
  );
}

function placed(scale: number, art: string) {
  return `<g transform="translate(12 12) scale(${scale}) rotate(-8) translate(-12 -12)">${art}</g>`;
}

const svg = (defs: string, art: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${IMAGE_SIZE}" height="${IMAGE_SIZE}" viewBox="0 0 24 24"><defs>${defs}</defs>${art}</svg>`;

const ON_TILE = 0.66;
// Android shows the middle 72 of its 108-wide layers, then cuts a shape.
const ON_ANDROID = (0.58 * 72) / 108;

export const BRAND_IMAGES = {
  'icon.png': svg(TILE + leafFill(GREEN), TILE_FILL + leaf(ON_TILE, '#FFFFFF')),
  'icon-dark.png': svg(leafFill(GREEN), leaf(ON_TILE, '#FFFFFF')),
  'icon-tinted.png': svg(
    leafFill(GREY),
    `<rect width="24" height="24" fill="#000000"/>${leaf(ON_TILE, '#000000')}`,
  ),
  'android-tile.png': svg(TILE, TILE_FILL),
  'android-leaf.png': svg(leafFill(GREEN), leaf(ON_ANDROID, '#FFFFFF')),
  // Android uses only the shape and paints it itself, so the vein is a gap.
  'android-one-color.png': svg(
    `<mask id="gap" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#FFFFFF"/>${vein('#000000')}</mask>`,
    placed(
      ON_ANDROID,
      `<path d="${LEAF_PATH}" fill="#FFFFFF" mask="url(#gap)"/>`,
    ),
  ),
  'splash.png': svg(leafFill(GREEN), leaf(1, '#FFFFFF')),
} as const;

function draw(source: string) {
  return new Resvg(source, { font: { loadSystemFonts: false } }).render();
}

export function render(name: keyof typeof BRAND_IMAGES) {
  return draw(BRAND_IMAGES[name]);
}

/** The pixels of a saved picture, in the same form as `render`. */
export function renderPng(png: Buffer) {
  return draw(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${IMAGE_SIZE}" height="${IMAGE_SIZE}"><image width="${IMAGE_SIZE}" height="${IMAGE_SIZE}" href="data:image/png;base64,${png.toString('base64')}"/></svg>`,
  ).pixels;
}
