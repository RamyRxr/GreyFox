/**
 * Cuts the GreyFox fox out of its background: reads `docs/logo/greyfox logo.jpg`
 * (the logo as drawn, on a pale backdrop with a soft drop shadow) and writes
 * `docs/logo/greyfox-logo.png`, the same fox on transparency. Every app icon
 * and the header mark are made from that PNG by `scripts/make-icons.mjs`.
 *
 * Run it only if the artwork changes:
 *
 *   npm install --no-save sharp
 *   node scripts/make-logo-cutout.mjs
 *
 * `--no-save` puts the image library in node_modules for this run without
 * adding it to package.json or the lockfile: the app never needs it, and a
 * native package in the lockfile is the kind of thing that has broken the
 * cloud build's install before.
 *
 * ## How the fox is found
 *
 * Asking "is this pixel different from the backdrop?" does not work here. The
 * logo has a soft shadow just outside its outline, and any colour threshold
 * that keeps the fox's pale highlights also keeps that shadow, which then
 * shows as a grey halo on a dark icon.
 *
 * So the question is a different one: **can this pixel be reached from the
 * picture's border without crossing a hard edge?** The backdrop and its soft
 * shadow change slowly, so the fill walks through all of it. The fox's outline
 * is a sharp transition, so the fill stops there. Everything the fill did not
 * reach is the fox.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'docs', 'logo', 'greyfox logo.jpg');
const TARGET = join(ROOT, 'docs', 'logo', 'greyfox-logo.png');

/** Brightness change per pixel above which a pixel counts as an edge. Shadows are gentler. */
const MAX_GRADIENT = 14;
/** How far from the modelled backdrop a pixel may be and still be backdrop (the shadow is darker). */
const MAX_DISTANCE = 130;
/** Pixels trimmed off the fox's edge: they are part backdrop and would show as a pale fringe. */
const TRIM = 1;
/** Specks smaller than this are noise, not the fox. */
const MIN_PIECE = 600;
/** The outer strip used to learn what the backdrop looks like. */
const FRAME = 22;

const { data, info } = await sharp(readFileSync(SOURCE)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;

/* ---- the backdrop, as one smooth surface per colour channel ---- */

/** A quadratic in the pixel's position, normalised to -1…1. */
const terms = (x, y) => {
  const u = (x / (W - 1)) * 2 - 1;
  const v = (y / (H - 1)) * 2 - 1;
  return [1, u, v, u * u, u * v, v * v];
};

/** Solves A·x = b by Gaussian elimination. The matrices here are 6×6. */
function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c += 1) {
    let pivot = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(M[r][c]) > Math.abs(M[pivot][c])) pivot = r;
    [M[c], M[pivot]] = [M[pivot], M[c]];
    for (let r = c + 1; r < n; r += 1) {
      const factor = M[r][c] / M[c][c];
      for (let k = c; k <= n; k += 1) M[r][k] -= factor * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r -= 1) {
    let sum = M[r][n];
    for (let k = r + 1; k < n; k += 1) sum -= M[r][k] * x[k];
    x[r] = sum / M[r][r];
  }
  return x;
}

// Least squares over the frame, where there is only backdrop.
const surfaces = [0, 1, 2].map((channel) => {
  const AtA = Array.from({ length: 6 }, () => new Array(6).fill(0));
  const Atb = new Array(6).fill(0);
  for (let y = 0; y < H; y += 3) {
    for (let x = 0; x < W; x += 3) {
      if (!(x < FRAME || y < FRAME || x >= W - FRAME || y >= H - FRAME)) continue;
      const f = terms(x, y);
      const value = data[(y * W + x) * 3 + channel];
      for (let i = 0; i < 6; i += 1) {
        Atb[i] += f[i] * value;
        for (let j = 0; j < 6; j += 1) AtA[i][j] += f[i] * f[j];
      }
    }
  }
  return solve(AtA, Atb);
});
const backdrop = (x, y, channel) => terms(x, y).reduce((sum, f, i) => sum + surfaces[channel][i] * f, 0);

/* ---- how far each pixel is from the backdrop, and how sharply it changes ---- */

const distance = new Float32Array(W * H);
const brightness = new Float32Array(W * H);
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const p = y * W + x;
    let squares = 0;
    for (let channel = 0; channel < 3; channel += 1) squares += (data[p * 3 + channel] - backdrop(x, y, channel)) ** 2;
    distance[p] = Math.sqrt(squares);
    brightness[p] = 0.299 * data[p * 3] + 0.587 * data[p * 3 + 1] + 0.114 * data[p * 3 + 2];
  }
}

// A 3×3 average first, so JPEG noise is not mistaken for an edge. The outer
// ring keeps its own values: left blank it would look like a huge edge.
const smoothed = Float32Array.from(brightness);
for (let y = 1; y < H - 1; y += 1) {
  for (let x = 1; x < W - 1; x += 1) {
    let sum = 0;
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) sum += brightness[(y + dy) * W + x + dx];
    smoothed[y * W + x] = sum / 9;
  }
}
const gradient = new Float32Array(W * H);
for (let y = 1; y < H - 1; y += 1) {
  for (let x = 1; x < W - 1; x += 1) {
    const p = y * W + x;
    const gx = (smoothed[p + 1] - smoothed[p - 1]) / 2;
    const gy = (smoothed[p + W] - smoothed[p - W]) / 2;
    gradient[p] = Math.sqrt(gx * gx + gy * gy);
  }
}

/* ---- grow the backdrop in from the border, through smooth pixels only ---- */

const isBackdrop = new Uint8Array(W * H);
const queue = new Int32Array(W * H);
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const passable = (p) => gradient[p] < MAX_GRADIENT && distance[p] < MAX_DISTANCE;

let head = 0;
let tail = 0;
const seed = (p) => {
  if (!isBackdrop[p] && passable(p)) {
    isBackdrop[p] = 1;
    queue[tail++] = p;
  }
};
for (let x = 0; x < W; x += 1) { seed(x); seed((H - 1) * W + x); }
for (let y = 0; y < H; y += 1) { seed(y * W); seed(y * W + W - 1); }

while (head < tail) {
  const p = queue[head++];
  const x = p % W;
  const y = (p - x) / W;
  for (const [dx, dy] of NEIGHBOURS) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    seed(ny * W + nx);
  }
}

let mask = new Uint8Array(W * H);
for (let p = 0; p < W * H; p += 1) mask[p] = isBackdrop[p] ? 0 : 1;

/* ---- drop specks, trim the fringe, soften the edge ---- */

{
  const piece = new Int32Array(W * H).fill(-1);
  const areas = [];
  for (let start = 0; start < W * H; start += 1) {
    if (!mask[start] || piece[start] !== -1) continue;
    let h = 0;
    let t = 0;
    queue[t++] = start;
    piece[start] = areas.length;
    let area = 0;
    while (h < t) {
      const p = queue[h++];
      area += 1;
      const x = p % W;
      const y = (p - x) / W;
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (mask[q] && piece[q] === -1) {
          piece[q] = areas.length;
          queue[t++] = q;
        }
      }
    }
    areas.push(area);
  }
  for (let p = 0; p < W * H; p += 1) if (mask[p] && areas[piece[p]] < MIN_PIECE) mask[p] = 0;
}

for (let pass = 0; pass < TRIM; pass += 1) {
  const next = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y += 1) {
    for (let x = 1; x < W - 1; x += 1) {
      const p = y * W + x;
      next[p] = mask[p] && mask[p - 1] && mask[p + 1] && mask[p - W] && mask[p + W] ? 1 : 0;
    }
  }
  mask = next;
}

// The library hands a one-channel image back with three channels, so the
// stride is read from what it reports rather than assumed.
const { data: blurred, info: blurInfo } = await sharp(Buffer.from(mask.map((v) => v * 255)), {
  raw: { width: W, height: H, channels: 1 },
}).blur(0.8).raw().toBuffer({ resolveWithObject: true });
const alpha = new Uint8Array(W * H);
for (let p = 0; p < W * H; p += 1) {
  alpha[p] = Math.max(0, Math.min(255, Math.round(((blurred[p * blurInfo.channels] - 70) / (190 - 70)) * 255)));
}

/* ---- write the fox alone, cropped to its edges ---- */

const rgba = Buffer.alloc(W * H * 4);
let minX = W;
let minY = H;
let maxX = 0;
let maxY = 0;
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const p = y * W + x;
    rgba[p * 4] = data[p * 3];
    rgba[p * 4 + 1] = data[p * 3 + 1];
    rgba[p * 4 + 2] = data[p * 3 + 2];
    rgba[p * 4 + 3] = alpha[p];
    if (alpha[p] > 8) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
}

const png = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
  .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
  .png()
  .toBuffer();
writeFileSync(TARGET, png);
process.stdout.write(`greyfox-logo.png  ${maxX - minX + 1}×${maxY - minY + 1}  ${(png.length / 1024).toFixed(0)} KB\n`);
