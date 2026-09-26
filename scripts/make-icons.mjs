/**
 * Draws every app icon from the GreyFox mark — the same fox the app draws in
 * `src/components/layout/logo.tsx`, so the icon on the home screen and the
 * logo in the header are one shape.
 *
 * Run it after changing the mark or its colours:
 *
 *   npm install --no-save @resvg/resvg-js
 *   node scripts/make-icons.mjs
 *
 * `--no-save` puts the SVG renderer in node_modules for this run without
 * adding it to package.json or the lockfile. The app never needs it, and a
 * native package in the lockfile is exactly the kind of thing that has broken
 * the cloud build's install before.
 *
 * The files it writes are native assets: a phone shows them only after a new
 * build (`eas build`), not after a reload.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { Resvg } = require('@resvg/resvg-js');

const IMAGES = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'images');

/*
  The mark on its 24-unit grid, copied from `logo.tsx`. Change both together.
  The head and ears are one path; the eyes and snout are cut through it.
*/
const HEAD = 'M2.6 2.2l5 3.3A9.9 9.9 0 0 1 12 4.7c1.6 0 3.1.3 4.4.8l5-3.3-.7 5.6c1 1.4 1.5 3 1.5 4.7 0 4.7-4.3 8.6-10.2 9.5C6.1 21 1.8 17.1 1.8 12.4c0-1.7.5-3.3 1.5-4.7L2.6 2.2z';
const EYES = 'M8.2 11.1h1.9M13.9 11.1h1.9';
const SNOUT = 'M12 13.9l-1.7 1.5h3.4L12 13.9z';

/** The dark theme's accent (`theme/tokens.ts`), and the surface `app.json` puts behind the icon and splash. */
const ACCENT = '#9384f7';
const SURFACE = '#161826';
/** One-colour icons are white: Android tints them itself. */
const WHITE = '#ffffff';

/** The middle of the head on its grid. */
const CENTRE = { x: 12, y: 12.05 };
/** How far the furthest point of the head — an ear tip — reaches from that middle. */
const REACH = 13.62;
/** The head's width on its grid, ear to ear at the widest. */
const WIDTH = 20.4;

/**
 * The share of an Android adaptive icon that survives every launcher's mask.
 *
 * The layer is 108 units across, and a launcher may crop it to a circle, a
 * squircle or a square; only a circle 66 units across is guaranteed to be
 * visible. The fox is scaled so its ear tips stay inside that circle, with a
 * little air.
 */
const ADAPTIVE_SAFE = 66 / 108;

function adaptiveScale(size) {
  return ((size * ADAPTIVE_SAFE) / 2 / REACH) * 0.95;
}

/**
 * The fox at `scale`, centred on (cx, cy). The eyes and snout are real holes
 * (a mask, not a painted shape), so whatever sits behind the icon shows
 * through them — the launcher's background layer, or the splash colour.
 */
function fox(color, scale, cx, cy) {
  const tx = cx - CENTRE.x * scale;
  const ty = cy - CENTRE.y * scale;
  return [
    `<g transform="translate(${tx} ${ty}) scale(${scale})">`,
    '<defs><mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">',
    `<path d="${HEAD}" fill="white"/>`,
    `<path d="${EYES}" stroke="black" stroke-width="1.7" stroke-linecap="round" fill="none"/>`,
    `<path d="${SNOUT}" fill="black"/>`,
    '</mask></defs>',
    `<path d="${HEAD}" fill="${color}" mask="url(#cut)"/>`,
    '</g>',
  ].join('');
}

function svg({ size, background, color, scale }) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : '',
    color ? fox(color, scale, size / 2, size / 2) : '',
    '</svg>',
  ].join('');
}

const ICONS = [
  {
    // The main icon, and the iOS one. Full bleed on purpose: each platform
    // rounds the corners itself, and a pre-rounded icon gets rounded twice.
    file: 'icon.png',
    size: 1024,
    background: SURFACE,
    color: ACCENT,
    scale: 28,
  },
  {
    // Android's adaptive icon, front layer: the fox alone on transparency,
    // inside the safe circle.
    file: 'android-icon-foreground.png',
    size: 512,
    color: ACCENT,
    scale: adaptiveScale(512),
  },
  {
    // The back layer: flat, the same surface as `backgroundColor` in app.json.
    file: 'android-icon-background.png',
    size: 512,
    background: SURFACE,
  },
  {
    // One colour, on transparency. Android 13+ tints it for themed icons, and
    // `expo-notifications` uses it as the small icon on run alerts — where a
    // coloured image would show as a white square.
    file: 'android-icon-monochrome.png',
    size: 432,
    color: WHITE,
    scale: adaptiveScale(432),
  },
  {
    // The splash screen draws this at `imageWidth` (76) on the splash colour,
    // so the fox fills the image: any padding here would shrink it on screen.
    file: 'splash-icon.png',
    size: 512,
    color: ACCENT,
    scale: (512 * 0.9) / WIDTH,
  },
  {
    // The browser tab, if the app is ever run on the web.
    file: 'favicon.png',
    size: 48,
    color: ACCENT,
    scale: (48 * 0.9) / WIDTH,
  },
];

mkdirSync(IMAGES, { recursive: true });
for (const icon of ICONS) {
  const png = new Resvg(svg(icon)).render().asPng();
  writeFileSync(join(IMAGES, icon.file), png);
  process.stdout.write(`${icon.file}  ${icon.size}×${icon.size}  ${(png.length / 1024).toFixed(1)} KB\n`);
}
