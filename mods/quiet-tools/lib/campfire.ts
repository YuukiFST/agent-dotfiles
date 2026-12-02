// The campfire working art: a dot-map fire on the terminal's own background, the way the
// black-hole art drew. Two crossed logs sit on the last rows; above them a flame narrows
// toward the top, its edge broken by value noise that scrolls upward so it flickers, and
// a few sparks drift above it. '#' is the hot body, '.' the thin edge and the sparks.
import { encodeBase64, RASTER_DEFAULT_COLOR } from "./raster";

/** The Raster's `key` inside the Spinner drawing, what `$.ui.blit` names to repaint it. */
export const CAMPFIRE_RASTER_KEY = "quiet-tools-campfire";

/** How often the fire advances one frame. */
export const CAMPFIRE_TICK_MS = 120;

/** The logs, bottom rows of the art; '=' is wood, anything else leaves the fire through. */
const LOGS = ["      ====      ====      ", "         ===  ===         "] as const;

export const CAMPFIRE_COLUMNS = LOGS[0].length;
export const CAMPFIRE_ROWS = 12;

const FIRE_ROWS = CAMPFIRE_ROWS - LOGS.length;
const HASH = 0x23;
const DOT = 0x2e;
const LOG = 0x3d;
const SPACE = 0x20;

const WOOD = 0x7a4a2a;
const CORE = 0xffe9a8;
const FLAME = 0xffb347;
const EDGE = 0xff6a2b;
const TIP = 0xc4372a;

/** A fixed pseudo-random value in 0..1 for (x, y) under `seed`. */
function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 2D value noise in 0..1. */
function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const top = lerp(hash(xi, yi, seed), hash(xi + 1, yi, seed), xf);
  const bottom = lerp(hash(xi, yi + 1, seed), hash(xi + 1, yi + 1, seed), xf);
  return lerp(top, bottom, yf);
}

function mixColor(a: number, b: number, t: number): number {
  const channel = (shift: number): number => Math.round(lerp((a >> shift) & 0xff, (b >> shift) & 0xff, t));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/** Hot near the base, cooling to red at the tips. */
function flameColor(heat: number, height: number): number {
  if (heat > 0.9 && height < 0.5) return mixColor(FLAME, CORE, Math.min(1, (heat - 0.9) * 3));
  if (height < 0.55) return mixColor(EDGE, FLAME, Math.min(1, heat));
  return mixColor(TIP, EDGE, Math.max(0, 1 - (height - 0.55) * 2));
}

type Cell = { glyph: number; color: number };

/** One cell of the fire at scene time `t` seconds. */
function fireCell(column: number, row: number, t: number): Cell {
  const height = (FIRE_ROWS - row) / FIRE_ROWS;
  const across = (column + 0.5 - CAMPFIRE_COLUMNS / 2) / (CAMPFIRE_COLUMNS / 2);
  const sway = (noise(height * 2, t * 0.9, 3) - 0.5) * 0.5 * height;
  const width = 0.62 * Math.pow(Math.max(0, 1 - height), 0.9);
  const body = 1 - Math.abs(across - sway) / Math.max(width, 0.01);
  const flicker = noise(column * 0.45, row * 0.55 + t * 3.2, 7);
  const heat = body * 1.15 + (flicker - 0.5) * 0.9 - height * 0.25;
  if (heat > 0.55) return { glyph: HASH, color: flameColor(heat, height) };
  if (heat > 0.12) return { glyph: DOT, color: flameColor(heat, height) };
  // Sparks: a sparse field that scrolls upward above the flame's lower third.
  if (height > 0.35 && hash(column, Math.floor(row + t * 5), 11) > 0.985) return { glyph: DOT, color: FLAME };
  return { glyph: SPACE, color: 0 };
}

/** One cell of the art at scene time `t`: wood on the log rows, fire everywhere else. */
function artCell(column: number, row: number, t: number): Cell {
  const logRow = LOGS[row - FIRE_ROWS];
  if (logRow !== undefined && logRow[column] === "=") return { glyph: LOG, color: WOOD };
  return fireCell(column, row, t);
}

export type CampfireCells = {
  rows: number;
  /** The packed `cells` string for a Raster of `columns` by `rows`. */
  cells: string;
};

/**
 * Pack the art for a Raster `columns` wide at `tick`: centered, padded with default
 * spaces, and cropped evenly on both sides when the row is narrower than the art.
 */
export function packCampfireCells(columns: number, tick: number): CampfireCells {
  const rows = CAMPFIRE_ROWS;
  const t = (tick * CAMPFIRE_TICK_MS) / 1000;
  const offset = Math.floor((columns - CAMPFIRE_COLUMNS) / 2);
  const words = new Uint32Array(columns * rows * 3);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const artColumn = column - offset;
      const cell = artColumn >= 0 && artColumn < CAMPFIRE_COLUMNS ? artCell(artColumn, row, t) : undefined;
      const blank = cell === undefined || cell.glyph === SPACE;
      const at = (row * columns + column) * 3;
      words[at] = blank ? SPACE : cell.glyph;
      words[at + 1] = blank ? RASTER_DEFAULT_COLOR : cell.color;
      words[at + 2] = RASTER_DEFAULT_COLOR;
    }
  }
  return { rows, cells: encodeBase64(new Uint8Array(words.buffer)) };
}
