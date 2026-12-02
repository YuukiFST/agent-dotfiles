// quiet-tools under `claude plugin test`: the campfire art that replaces the stock
// working row while Calm is on, its frames on the mocked clock, and its size against the
// viewport.
import { describe, expect, test } from "claude-code/testing";
import { CAMPFIRE_COLUMNS, CAMPFIRE_ROWS } from "../lib/campfire";
import { boxOf, calmCommand, decodeCells, isStock, rasterOf, spinner, unmeasuredSpinner, world } from "./support";

const DEFAULT = 0x01000000;
const TICK = 120;
const ROWS = CAMPFIRE_ROWS;
const sessionStart = { cwd: "/work", surface: "terminal" as const, isInteractive: true };

/** Where the art starts in a raster `columns` wide; negative when the row crops it. */
const artLeft = (columns: number): number => Math.floor((columns - CAMPFIRE_COLUMNS) / 2);

describe("the campfire art", () => {
  test("replaces the spinner with the art, centered in the row inside the transcript margin", async ($, on) => {
    world(on, { calm: true });
    const raster = rasterOf(await $.ui.render(spinner("agent-main", { columns: 80, rows: 24 })));
    expect(raster).toBeDefined();
    expect(raster!.key).toBe("quiet-tools-campfire");
    expect(raster!.columns).toBe(78);
    expect(raster!.rows).toBe(ROWS);
    const { glyphs, foregrounds, backgrounds } = decodeCells(raster!.cells, 78, ROWS);
    // Fire and wood only: '#' hot, '.' edge and sparks, '=' logs, nothing outside the art's columns.
    const left = artLeft(78);
    for (const row of glyphs) {
      expect(row).toMatch(/^[#.= ]*$/);
      expect(row.slice(0, left).trim()).toBe("");
      expect(row.slice(left + CAMPFIRE_COLUMNS).trim()).toBe("");
    }
    expect(glyphs.join("")).toContain("#");
    expect(glyphs.join("")).toContain(".");
    expect(glyphs.join("")).toContain("=");
    // Every glyph carries a color on the terminal's own background; every blank cell keeps the default.
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < 78; column += 1) {
        const blank = glyphs[row]![column] === " ";
        expect(foregrounds[row]![column] === DEFAULT, `row ${row} column ${column}`).toBe(blank);
      }
    }
    expect(backgrounds.flat().every((color) => color === DEFAULT)).toBe(true);
  });

  test("leaves one blank row above the art so it stays off the highlighted prompt", async ($, on) => {
    world(on, { calm: true });
    const wrapper = boxOf(await $.ui.render(spinner()));
    expect(wrapper?.props?.paddingTop).toBe(1);
  });

  test("moves every tick through blits of the mounted size", async ($, on) => {
    const { clock, journal } = world(on, { calm: true });
    await $.session.start(sessionStart);
    const raster = rasterOf(await $.ui.render(spinner("agent-main", { columns: 80, rows: 24 })))!;
    const first = decodeCells(raster.cells, 78, ROWS);
    await clock.advance(TICK);
    expect(journal.blits).toHaveLength(1);
    expect(journal.blits[0]).toMatchObject({ requestId: "agent-main", key: "quiet-tools-campfire", columns: 78, rows: ROWS });
    const next = decodeCells(journal.blits[0]!.cells, 78, ROWS);
    expect([next.glyphs, next.foregrounds]).not.toEqual([first.glyphs, first.foregrounds]);
  });

  test("stops blitting a site the surface denies and resumes when the spinner is drawn again", async ($, on) => {
    const { clock, journal, denyBlits } = world(on, { calm: true });
    await $.session.start(sessionStart);
    await $.ui.render(spinner());
    await clock.advance(TICK);
    expect(journal.blits).toHaveLength(1);
    denyBlits("nothing of quiet-tools is mounted there");
    await clock.advance(TICK);
    expect(journal.blits).toHaveLength(2);
    await clock.advance(TICK * 5);
    expect(journal.blits).toHaveLength(2);
    denyBlits(undefined);
    await $.ui.render(spinner());
    await clock.advance(TICK);
    expect(journal.blits).toHaveLength(3);
  });

  test("never blits while off, and drops every site when toggled off", async ($, on) => {
    const { clock, journal } = world(on, { calm: true });
    await $.session.start(sessionStart);
    await $.ui.render(spinner());
    await clock.advance(TICK);
    expect(journal.blits).toHaveLength(1);
    await $.command.run(calmCommand());
    await clock.advance(TICK * 4);
    expect(journal.blits).toHaveLength(1);
    expect(isStock(await $.ui.render(spinner()))).toBe(true);
    await clock.advance(TICK * 4);
    expect(journal.blits).toHaveLength(1);
  });

  test("sizes to the raster limits and crops a narrow row evenly on both sides", async ($, on) => {
    world(on, { calm: true });
    expect(rasterOf(await $.ui.render(unmeasuredSpinner("a")))!.columns).toBe(78);
    expect(rasterOf(await $.ui.render(spinner("b", { columns: 900, rows: 40 })))!.columns).toBe(512);
    const wide = decodeCells(rasterOf(await $.ui.render(spinner("d", { columns: 80, rows: 40 })))!.cells, 78, ROWS).glyphs;
    const narrow = rasterOf(await $.ui.render(spinner("c", { columns: 32, rows: 40 })))!;
    expect(narrow.columns).toBe(30);
    const start = artLeft(78) - artLeft(30);
    expect(decodeCells(narrow.cells, 30, ROWS).glyphs).toEqual(wide.map((row) => row.slice(start, start + 30)));
  });

  test("leaves a non-terminal surface to the engine", async ($, on) => {
    const { clock, journal } = world(on, { calm: true });
    const desktop = { ...spinner(), surface: "desktop" as const };
    expect(isStock(await $.ui.render(desktop as never))).toBe(true);
    await clock.advance(TICK * 4);
    expect(journal.blits).toHaveLength(0);
  });
});
