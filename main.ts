// news-image-20261126 - "The World in One Day"
//
// A self-contained Node 22 program (standard library only, no network) that
// paints a 1024x1024 newspaper front page summing up Thursday 26 November
// 2026 and saves it as /output/entry.png. Fully deterministic: two runs
// produce byte-identical files.
//
// The six stories, each first reported on 26 November 2026:
//  1. The US proposes new tariffs on 14 trading partners over excess capacity.
//  2. A fuel tanker fire on Cairo's Ring Road kills 31 people in Giza.
//  3. Russian missiles hit a Kyiv shopping centre, wounding seven.
//  4. Iran says a mine hit a supertanker carrying 2m barrels near Hormuz.
//  5. Israeli strikes kill nine in Gaza, including a deputy education minister.
//  6. Solomon Islands signs a treaty naming Australia its main security partner.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;
const buf = new Uint8Array(W * H * 4);

type RGB = [number, number, number];

function put(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
  buf[i + 3] = 255;
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  // Fill by stamping single pixels; put() clips to the canvas.
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) put(xx, yy, c);
  }
}

function frame(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  // Four line strokes, one per side, inset by k for thickness.
  for (let k = 0; k < t; k++) {
    seg(x + k, y + k, x + w - 1 - k, y + k, c);
    seg(x + k, y + h - 1 - k, x + w - 1 - k, y + h - 1 - k, c);
    seg(x + k, y + k, x + k, y + h - 1 - k, c);
    seg(x + w - 1 - k, y + k, x + w - 1 - k, y + h - 1 - k, c);
  }
}

// A line drawn by stepping along it (DDA), stamping a square brush of side t.
function seg(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const dx = (x1 - x0) / steps;
  const dy = (y1 - y0) / steps;
  const r = Math.floor(t / 2);
  for (let i = 0; i <= steps; i++) {
    const cx = Math.round(x0 + dx * i);
    const cy = Math.round(y0 + dy * i);
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) put(cx + ox, cy + oy, c);
    }
  }
}

// Paint a filled disc by testing every pixel in its bounding square.
function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++) {
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) put(xx, yy, c);
    }
  }
}

// Paint a filled triangle by sweeping rows and filling the span between
// the two edges that cross each row.
function tri(
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number,
  c: RGB,
): void {
  const v = [[x0, y0], [x1, y1], [x2, y2]].sort((a, b) => a[1] - b[1]);
  const [ax, ay] = v[0];
  const [bx, by] = v[1];
  const [cx, cy] = v[2];
  const at = (xA: number, yA: number, xB: number, yB: number, yy: number): number =>
    yB === yA ? xA : xA + ((yy - yA) * (xB - xA)) / (yB - yA);
  for (let yy = ay; yy <= cy; yy++) {
    const xa = at(ax, ay, cx, cy, yy);
    const xb = yy <= by ? at(ax, ay, bx, by, yy) : at(bx, by, cx, cy, yy);
    const lo = Math.ceil(Math.min(xa, xb));
    const hi = Math.floor(Math.max(xa, xb));
    for (let xx = lo; xx <= hi; xx++) put(xx, yy, c);
  }
}

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is seven rows of five bits: bit 4 is the
// leftmost cell, bit 0 the rightmost. Uppercase, digits and the punctuation
// the headlines need.
// ---------------------------------------------------------------------------
const GLYPHS: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x13, 0x11, 0x11, 0x0e],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x19, 0x15, 0x13, 0x13, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x13, 0x15, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x14, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  "3": [0x1e, 0x01, 0x01, 0x0e, 0x01, 0x01, 0x1e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x0e, 0x10, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x02, 0x04, 0x04, 0x04],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x01, 0x0e],
  " ": [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  ".": [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c],
  ",": [0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c, 0x08],
  ":": [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x00],
  ";": [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0x00, 0x04],
  "'": [0x04, 0x04, 0x08, 0x00, 0x00, 0x00, 0x00],
  "-": [0x00, 0x00, 0x00, 0x0e, 0x00, 0x00, 0x00],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  "&": [0x0c, 0x12, 0x12, 0x08, 0x15, 0x12, 0x0d],
  "%": [0x11, 0x12, 0x02, 0x04, 0x08, 0x12, 0x11],
  "+": [0x00, 0x04, 0x04, 0x1f, 0x04, 0x04, 0x00],
  "=": [0x00, 0x00, 0x1f, 0x00, 0x1f, 0x00, 0x00],
  '"': [0x0a, 0x0a, 0x0a, 0x00, 0x00, 0x00, 0x00],
  "\u2022": [0x00, 0x00, 0x0e, 0x0e, 0x0e, 0x00, 0x00],
};

function measure(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

// Draw one 5x7 glyph with its top-left cell at (gx, y).
function drawGlyph(gx: number, y: number, ch: string, scale: number, c: RGB): void {
  const rows = GLYPHS[ch] ?? GLYPHS["?"];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      if ((rows[row] >> (4 - col)) & 1) {
        rect(gx + col * scale, y + row * scale, scale, scale, c);
      }
    }
  }
}

function print(x: number, y: number, text: string, scale: number, c: RGB): void {
  const upper = text.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    drawGlyph(x + i * 6 * scale, y, upper[i], scale, c);
  }
}

function printCentred(cx: number, y: number, text: string, scale: number, c: RGB): void {
  print(cx - Math.floor(measure(text, scale) / 2), y, text, scale, c);
}

// Greedy word wrap to a maximum character count per line.
function splitLines(text: string, maxChars: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line === "" ? word : line + " " + word;
    if (next.length > maxChars && line !== "") {
      out.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== "") out.push(line);
  return out;
}

// ---------------------------------------------------------------------------
// PNG writer (truecolour, no filter): bitwise CRC32, chunk assembly, zlib.
// Standard library only.
// ---------------------------------------------------------------------------
function crcOf(data: Buffer): number {
  // CRC-32, bit by bit: no lookup table, just the polynomial.
  let v = 0xffffffff;
  for (const byte of data) {
    v ^= byte;
    for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
  }
  return (v ^ 0xffffffff) >>> 0;
}

function be32(n: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0, 0);
  return b;
}

function pngChunk(kind: string, data: Buffer): Buffer {
  const tag = Buffer.from(kind, "ascii");
  const parts = [be32(data.length), tag, data];
  const crc = be32(crcOf(Buffer.concat([tag, data])));
  parts.push(crc);
  return Buffer.concat(parts);
}

function pngBytes(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // 8-bit samples
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    raw.set(buf.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------
const PAPER: RGB = [247, 243, 234];
const INK: RGB = [24, 28, 34];
const NAVY: RGB = [14, 42, 71];
const GOLD: RGB = [242, 193, 78];
const WHITE: RGB = [255, 255, 255];
const PANEL: RGB = [255, 255, 255];

// ---------------------------------------------------------------------------
// Story artwork. Each painter fills a 486x120 strip inside its panel.
// ---------------------------------------------------------------------------

// 1. Tariffs: port sky, stacked cargo containers, a big "35%" duty plaque.
function artTariff(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, 64, [178, 205, 224]);
  rect(x, y + 64, w, h - 64, [120, 128, 136]);
  // Sun and clouds
  disc(x + 40, y + 22, 14, [250, 226, 140]);
  disc(x + 430, y + 18, 10, WHITE);
  disc(x + 448, y + 14, 12, WHITE);
  // Stacked containers, left and centre
  rect(x + 30, y + 44, 120, 34, [178, 52, 44]);
  rect(x + 30, y + 82, 120, 34, [24, 90, 120]);
  rect(x + 156, y + 44, 120, 34, [24, 90, 120]);
  rect(x + 156, y + 82, 120, 34, [210, 160, 40]);
  for (const cx of [30, 156]) {
    for (let i = 1; i < 6; i++) seg(x + cx + i * 20, y + 44, x + cx + i * 20, y + 78, [0, 0, 0], 1);
    for (let i = 1; i < 6; i++) seg(x + cx + i * 20, y + 82, x + cx + i * 20, y + 116, [0, 0, 0], 1);
  }
  // Crane hook above the stack
  seg(x + 320, y + 0, x + 320, y + 30, [60, 60, 66], 4);
  rect(x + 308, y + 30, 24, 12, [60, 60, 66]);
  // Duty plaque, right
  rect(x + 330, y + 52, 140, 56, [24, 28, 34]);
  frame(x + 330, y + 52, 140, 56, GOLD, 3);
  print(x + 344, y + 60, "35%", 4, WHITE);
  print(x + 344, y + 92, "TOP RATE", 2, GOLD);
}

// 2. Cairo tanker fire: night road, overturned tanker, flames and smoke.
function artFire(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, 60, [28, 30, 42]);
  rect(x, y + 60, w, h - 60, [52, 52, 58]);
  // Road markings
  for (let i = 0; i < 8; i++) rect(x + 20 + i * 60, y + 88, 30, 4, [220, 200, 120]);
  // Overturned tanker truck, centre-left
  rect(x + 60, y + 66, 150, 26, [200, 200, 204]);
  frame(x + 60, y + 66, 150, 26, [90, 90, 96], 2);
  disc(x + 92, y + 96, 10, [20, 20, 24]);
  disc(x + 180, y + 96, 10, [20, 20, 24]);
  rect(x + 210, y + 72, 34, 20, [160, 40, 32]);
  // Flames rising from the tanker
  tri(x + 80, y + 66, x + 104, y + 10, x + 128, y + 66, [240, 120, 20]);
  tri(x + 110, y + 66, x + 128, y + 26, x + 146, y + 66, [250, 190, 40]);
  tri(x + 150, y + 66, x + 168, y + 18, x + 186, y + 66, [240, 120, 20]);
  // Smoke columns
  disc(x + 120, y + 8, 12, [110, 108, 104]);
  disc(x + 150, y + 2, 10, [130, 128, 124]);
  // Death toll plaque, right, clear of the flames
  rect(x + 300, y + 14, 180, 52, [24, 28, 34]);
  frame(x + 300, y + 14, 180, 52, GOLD, 3);
  print(x + 312, y + 22, "31 KILLED", 3, WHITE);
  print(x + 312, y + 48, "GIZA RING ROAD", 2, GOLD);
}

// 3. Kyiv strike: dusk skyline, missile streak, blast over a shopping centre.
function artKyiv(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, 70, [70, 84, 118]);
  rect(x, y + 70, w, h - 70, [40, 44, 54]);
  // Skyline silhouettes
  rect(x + 20, y + 30, 60, 40, [30, 34, 44]);
  rect(x + 90, y + 18, 50, 52, [30, 34, 44]);
  rect(x + 150, y + 38, 70, 32, [30, 34, 44]);
  rect(x + 360, y + 26, 60, 44, [30, 34, 44]);
  rect(x + 430, y + 40, 40, 30, [30, 34, 44]);
  // Lit windows
  for (let i = 0; i < 4; i++) rect(x + 30 + i * 14, y + 40, 6, 8, [250, 210, 90]);
  for (let i = 0; i < 3; i++) rect(x + 100 + i * 14, y + 28, 6, 8, [250, 210, 90]);
  // Missile streak across the sky
  seg(x + 250, y + 8, x + 320, y + 46, [255, 220, 120], 3);
  disc(x + 322, y + 48, 6, [255, 240, 160]);
  // Blast over the shopping centre, centre
  disc(x + 250, y + 62, 18, [250, 140, 30]);
  disc(x + 250, y + 62, 10, [255, 210, 80]);
  tri(x + 226, y + 70, x + 250, y + 40, x + 274, y + 70, [250, 170, 50]);
  // Shopping centre block
  rect(x + 200, y + 78, 100, 34, [150, 156, 164]);
  frame(x + 200, y + 78, 100, 34, [40, 44, 52], 2);
  print(x + 214, y + 88, "MALL", 3, [24, 28, 34]);
  // Wounded plaque, bottom right on the ground, clear of the skyline
  rect(x + 330, y + 66, 140, 52, [24, 28, 34]);
  frame(x + 330, y + 66, 140, 52, GOLD, 3);
  print(x + 342, y + 74, "7 HURT", 3, WHITE);
  print(x + 342, y + 100, "KYIV", 2, GOLD);
}

// 4. Hormuz tanker: teal sea, a supertanker, a spiked mine, "2M BARRELS".
function artTanker(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, 58, [200, 222, 228]);
  rect(x, y + 58, w, h - 62, [16, 96, 128]);
  // Sun, top left, clear of the plaque
  disc(x + 56, y + 18, 14, [250, 226, 140]);
  rect(x + 40, y + 44, 60, 10, [90, 110, 120]);
  // Supertanker hull and deck, centre-left
  rect(x + 90, y + 66, 220, 30, [140, 40, 32]);
  tri(x + 310, y + 66, x + 336, y + 82, x + 310, y + 96, [140, 40, 32]);
  rect(x + 110, y + 46, 30, 20, [230, 230, 230]);
  rect(x + 150, y + 52, 16, 14, [230, 230, 230]);
  rect(x + 180, y + 40, 40, 26, [200, 200, 200]);
  rect(x + 96, y + 96, 208, 6, [24, 28, 34]);
  // Cargo label on the hull
  print(x + 150, y + 72, "OIL", 3, WHITE);
  // Spiked naval mine, right of the ship
  disc(x + 380, y + 84, 12, [30, 34, 40]);
  for (let a = 0; a < 8; a++) {
    const rad = (a * Math.PI) / 4;
    seg(
      Math.round(x + 380 + 10 * Math.cos(rad)), Math.round(y + 84 + 10 * Math.sin(rad)),
      Math.round(x + 380 + 20 * Math.cos(rad)), Math.round(y + 84 + 20 * Math.sin(rad)),
      [30, 34, 40], 3,
    );
  }
  // Blast ring on the water
  disc(x + 380, y + 104, 8, [255, 220, 120]);
  // Cargo plaque, top right
  rect(x + 290, y + 8, 192, 40, [24, 28, 34]);
  frame(x + 290, y + 8, 192, 40, GOLD, 3);
  print(x + 300, y + 16, "2M BARRELS", 3, WHITE);
}

// 5. Gaza strikes: dark night, apartment blocks, flashes, "9 KILLED".
function artGaza(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, 66, [18, 22, 36]);
  rect(x, y + 66, w, h - 66, [44, 46, 56]);
  // Stars
  disc(x + 40, y + 14, 2, WHITE);
  disc(x + 120, y + 8, 2, WHITE);
  disc(x + 300, y + 12, 2, WHITE);
  disc(x + 420, y + 18, 2, WHITE);
  // Apartment blocks
  rect(x + 30, y + 34, 70, 38, [70, 74, 84]);
  rect(x + 110, y + 22, 80, 50, [58, 62, 72]);
  rect(x + 200, y + 40, 60, 32, [70, 74, 84]);
  rect(x + 340, y + 30, 70, 42, [58, 62, 72]);
  for (let i = 0; i < 3; i++) rect(x + 42 + i * 20, y + 44, 8, 10, [250, 210, 90]);
  for (let i = 0; i < 3; i++) rect(x + 124 + i * 22, y + 32, 8, 10, [250, 210, 90]);
  // Strike flashes over the middle block
  tri(x + 130, y + 22, x + 150, y + 0, x + 170, y + 22, [255, 200, 60]);
  disc(x + 150, y + 20, 8, [255, 230, 120]);
  tri(x + 360, y + 30, x + 375, y + 10, x + 390, y + 30, [255, 200, 60]);
  // Smoke
  disc(x + 150, y + 6, 10, [120, 118, 112]);
  // Death toll plaque, right, below the lowest block
  rect(x + 322, y + 66, 158, 52, [24, 28, 34]);
  frame(x + 322, y + 66, 158, 52, GOLD, 3);
  print(x + 332, y + 74, "9 KILLED", 3, WHITE);
  print(x + 332, y + 100, "GAZA", 2, GOLD);
}

// 6. Pacific treaty: two flags side by side over a blue sea, "NO BASES".
function artTreaty(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, 56, [150, 190, 220]);
  rect(x, y + 56, w, h - 56, [24, 90, 120]);
  // Waves
  for (let i = 0; i < 6; i++) seg(x + 20 + i * 80, y + 100, x + 60 + i * 80, y + 100, [180, 215, 235], 3);
  // Australian flag, left: blue field, Union Jack corner, stars
  rect(x + 30, y + 8, 150, 56, [0, 40, 104]);
  rect(x + 30, y + 8, 70, 28, [200, 30, 40]);
  seg(x + 30, y + 8, x + 100, y + 36, WHITE, 3);
  seg(x + 100, y + 8, x + 30, y + 36, WHITE, 3);
  disc(x + 150, y + 24, 5, WHITE);
  disc(x + 120, y + 50, 4, WHITE);
  disc(x + 160, y + 50, 4, WHITE);
  // Solomon Islands flag, right: blue over green diagonal, stars
  rect(x + 210, y + 8, 150, 56, [0, 90, 160]);
  tri(x + 210, y + 64, x + 360, y + 64, x + 360, y + 8, [0, 130, 70]);
  disc(x + 240, y + 24, 4, [250, 220, 60]);
  disc(x + 260, y + 38, 4, [250, 220, 60]);
  disc(x + 240, y + 52, 4, [250, 220, 60]);
  disc(x + 280, y + 22, 4, [250, 220, 60]);
  disc(x + 280, y + 52, 4, [250, 220, 60]);
  // Treaty plaque, bottom right over the sea, clear of both flags
  rect(x + 322, y + 66, 158, 52, [24, 28, 34]);
  frame(x + 322, y + 66, 158, 52, GOLD, 3);
  print(x + 332, y + 74, "NO BASES", 3, WHITE);
  print(x + 332, y + 100, "TREATY", 2, GOLD);
}

// ---------------------------------------------------------------------------
// Stories: kicker band, headline, deck, and the painter for each.
// ---------------------------------------------------------------------------
interface Story {
  kicker: string;
  band: RGB;
  title: string;
  deck: string;
  art: (x: number, y: number, w: number, h: number) => void;
}

const STORIES: Story[] = [
  {
    kicker: "TRADE - USA",
    band: [0, 90, 160],
    title: "US PROPOSES TARIFFS ON 14 TRADING PARTNERS",
    deck: "USTR SEEKS DUTIES UP TO 35% ON CHINA, EU, INDIA AND OTHERS",
    art: artTariff,
  },
  {
    kicker: "DISASTER - EGYPT",
    band: [178, 52, 44],
    title: "CAIRO FUEL TANKER FIRE KILLS 31",
    deck: "BLAZE ON GIZA RING ROAD CHARS 27 VEHICLES; DRIVER HELD",
    art: artFire,
  },
  {
    kicker: "WAR - UKRAINE",
    band: [88, 32, 32],
    title: "RUSSIAN MISSILES HIT KYIV SHOPPING CENTRE",
    deck: "SEVEN WOUNDED AS 113 DRONES FLY OVERNIGHT; GRAIN SHIPS HIT",
    art: artKyiv,
  },
  {
    kicker: "ENERGY - HORMUZ",
    band: [122, 84, 20],
    title: "SUPERTANKER HIT BY MINE NEAR STRAIT OF HORMUZ",
    deck: "TEHRAN SAYS MINE HIT SHIP WITH 2M BARRELS; CLAIM UNVERIFIED",
    art: artTanker,
  },
  {
    kicker: "MIDDLE EAST - GAZA",
    band: [40, 53, 147],
    title: "ISRAELI STRIKES KILL 9 IN GAZA",
    deck: "DEPUTY EDUCATION MINISTER AMONG DEAD ON THIRD NIGHT OF STRIKES",
    art: artGaza,
  },
  {
    kicker: "PACIFIC - SECURITY",
    band: [0, 102, 80],
    title: "SOLOMON ISLANDS PICKS AUSTRALIA AS SECURITY PARTNER",
    deck: "TREATY RULES OUT FOREIGN BASES IN PACIFIC ISLAND NATION",
    art: artTreaty,
  },
];

// ---------------------------------------------------------------------------
// Page furniture: masthead, strapline, 2x3 grid of story panels, footer.
// ---------------------------------------------------------------------------
function panel(x0: number, y0: number, pw: number, ph: number, s: Story): void {
  rect(x0, y0, pw, ph, PANEL);
  frame(x0, y0, pw, ph, [200, 192, 176], 2);
  // Kicker band
  rect(x0 + 2, y0 + 2, pw - 4, 30, s.band);
  print(x0 + 14, y0 + 11, s.kicker, 2, WHITE);
  // Artwork strip
  s.art(x0 + 2, y0 + 32, pw - 4, 120);
  // Headline, at most two lines
  for (const [i, ln] of splitLines(s.title, 25).slice(0, 2).entries()) {
    print(x0 + 14, y0 + 162 + i * 24, ln, 3, INK);
  }
  // Deck, at most three lines
  for (const [i, ln] of splitLines(s.deck, 38).slice(0, 3).entries()) {
    print(x0 + 14, y0 + 212 + i * 15, ln, 2, [74, 78, 84]);
  }
}

function page(): void {
  rect(0, 0, W, H, PAPER);
  // Masthead
  rect(16, 16, 992, 102, NAVY);
  frame(16, 16, 992, 102, GOLD, 3);
  printCentred(512, 32, "THE WORLD IN ONE DAY", 5, WHITE);
  printCentred(512, 80, "THURSDAY 26 NOVEMBER 2026", 3, GOLD);
  // Strapline
  printCentred(
    512, 130,
    "SIX STORIES THAT DEFINED THE DAY - FROM WASHINGTON TO HORMUZ",
    2, [90, 80, 66],
  );
  // Story grid: two columns, three rows
  const pw = 490;
  const ph = 262;
  for (let i = 0; i < STORIES.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    panel(16 + col * (pw + 12), 158 + row * (ph + 12), pw, ph, STORIES[i]);
  }
  // Footer ticker: more of the day's news, two lines below the grid
  printCentred(
    512, 976,
    "ALSO: NETANYAHU BRIBERY CHARGE DROPPED - KUWAIT DRONE KILLS 2",
    2, [90, 80, 66],
  );
  printCentred(512, 998, "ECB PICKS HERNANDEZ DE COS - MACY'S PARADE POSTPONED - EBOLA PASSES 12,000", 2, [90, 80, 66]);
}

// ---------------------------------------------------------------------------
// Entry point: paint the page, encode it, write /output/entry.png.
// ---------------------------------------------------------------------------
function main(): void {
  page();
  const png = pngBytes();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "entry.png"), png);
}

main();
