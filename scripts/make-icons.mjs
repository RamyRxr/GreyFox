/**
 * Makes every app icon, and the header mark, from the GreyFox logo: the fox
 * cut out of its background at `docs/logo/greyfox-logo.png` (made from the
 * original artwork by `scripts/make-logo-cutout.mjs`). The icon on the home
 * screen, the splash and the mark in the header are one picture.
 *
 * Run it after changing the cut-out or the colour behind the icon:
 *
 *   npm install --no-save sharp
 *   node scripts/make-icons.mjs
 *
 * `--no-save` puts the image library in node_modules for this run without
 * adding it to package.json or the lockfile. The app never needs it, and a
 * native package in the lockfile is exactly the kind of thing that has broken
 * the cloud build's install before.
 *
 * Everything it writes except `logo.png` is a native asset: a phone shows it
 * only after a new build (`eas build`), not after a reload.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'docs', 'logo', 'greyfox-logo.png');
const IMAGES = join(ROOT, 'assets', 'images');

/** The surface `app.json` puts behind the icon and the splash. */
const SURFACE = '#161826';

/**
 * The share of an Android adaptive icon that survives every launcher's mask.
 *
 * The layer is 108 units across, and a launcher may crop it to a circle, a
 * squircle or a square; only a circle 66 units across is guaranteed to be
 * visible. The fox is scaled so its furthest point stays inside that circle,
 * with a little air.
 */
const ADAPTIVE_SAFE = 66 / 108;

/** The header mark's height in pixels. It is drawn at about 30 points, so this is sharp at 3×. */
const MARK_HEIGHT = 320;

const logo = await sharp(readFileSync(SOURCE)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const FOX_W = logo.info.width;
const FOX_H = logo.info.height;
const logoPng = await sharp(logo.data, { raw: logo.info }).png().toBuffer();

/*
  Where to centre the fox. Its box is not its weight: the tails sit to the
  right and the head to the left, so centring the box looks lopsided. Halfway
  between the centre of the box and the centre of the weight looks right.
*/
let sumX = 0;
let sumY = 0;
let weight = 0;
for (let y = 0; y < FOX_H; y += 1) {
  for (let x = 0; x < FOX_W; x += 1) {
    const a = logo.data[(y * FOX_W + x) * 4 + 3] / 255;
    sumX += x * a;
    sumY += y * a;
    weight += a;
  }
}
const MIDDLE = {
  x: (sumX / weight + FOX_W / 2) / 2,
  y: (sumY / weight + FOX_H / 2) / 2,
};

/** How far the furthest solid point of the fox is from that middle. */
let REACH = 0;
for (let y = 0; y < FOX_H; y += 2) {
  for (let x = 0; x < FOX_W; x += 2) {
    if (logo.data[(y * FOX_W + x) * 4 + 3] < 128) continue;
    REACH = Math.max(REACH, Math.hypot(x - MIDDLE.x, y - MIDDLE.y));
  }
}

const adaptiveScale = (size) => ((size * ADAPTIVE_SAFE) / 2 / REACH) * 0.96;
/** The scale that makes the fox `share` of the picture's height. */
const heightScale = (size, share) => (size * share) / FOX_H;

/** A square picture, `background` or transparent, with the fox at `scale` in the middle. */
async function square(size, background, scale) {
  const fox = await sharp(logoPng)
    .resize({ width: Math.round(FOX_W * scale), height: Math.round(FOX_H * scale), kernel: 'lanczos3' })
    .png()
    .toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{
      input: fox,
      left: Math.round(size / 2 - MIDDLE.x * scale),
      top: Math.round(size / 2 - MIDDLE.y * scale),
    }])
    .png()
    .toBuffer();
}

/** The same shape in white, nothing else: Android tints it itself. */
async function whiteShape(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < info.width * info.height; i += 1) {
    data[i * 4] = 255;
    data[i * 4 + 1] = 255;
    data[i * 4 + 2] = 255;
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

const ICONS = [
  {
    // The main icon, and the iOS one. Full bleed on purpose: each platform
    // rounds the corners itself, and a pre-rounded icon gets rounded twice.
    file: 'icon.png',
    size: 1024,
    make: () => square(1024, SURFACE, heightScale(1024, 0.7)),
  },
  {
    // Android's adaptive icon, front layer: the fox alone on transparency,
    // inside the safe circle.
    file: 'android-icon-foreground.png',
    size: 512,
    make: () => square(512, null, adaptiveScale(512)),
  },
  {
    // The back layer: flat, the same surface as `backgroundColor` in app.json.
    file: 'android-icon-background.png',
    size: 512,
    make: () => sharp({ create: { width: 512, height: 512, channels: 4, background: SURFACE } }).png().toBuffer(),
  },
  {
    // One colour, on transparency. Android 13+ tints it for themed icons, and
    // `expo-notifications` uses it as the small icon on run alerts — where a
    // coloured image would show as a white square.
    file: 'android-icon-monochrome.png',
    size: 432,
    make: async () => whiteShape(await square(432, null, adaptiveScale(432))),
  },
  {
    // The splash screen draws this at `imageWidth` on the splash colour, so
    // the fox fills the image: any padding here would shrink it on screen.
    file: 'splash-icon.png',
    size: 512,
    make: () => square(512, null, heightScale(512, 0.92)),
  },
  {
    // The browser tab, if the app is ever run on the web.
    file: 'favicon.png',
    size: 48,
    make: () => square(48, null, heightScale(48, 0.92)),
  },
];

for (const icon of ICONS) {
  const png = await icon.make();
  writeFileSync(join(IMAGES, icon.file), png);
  process.stdout.write(`${icon.file}  ${icon.size}×${icon.size}  ${(png.length / 1024).toFixed(1)} KB\n`);
}

// The header mark: the fox alone, not square, at the size the app draws it.
const mark = await sharp(logoPng).resize({ height: MARK_HEIGHT, kernel: 'lanczos3' }).png().toBuffer();
const markInfo = await sharp(mark).metadata();
writeFileSync(join(IMAGES, 'logo.png'), mark);
process.stdout.write(
  `logo.png  ${markInfo.width}×${markInfo.height}  ${(mark.length / 1024).toFixed(1)} KB`
  + `  (width ÷ height = ${(markInfo.width / markInfo.height).toFixed(4)}, used by src/components/layout/logo.tsx)\n`,
);
