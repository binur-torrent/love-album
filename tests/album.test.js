import test from "node:test";
import assert from "node:assert/strict";
import { initialAlbum, bookSheets, deletePage, place, insert, fit, ROWS, COLS, firstEmpty, resizeFromCorner } from "../src/album.js";

function check(pages, expected) {
  assert.equal(pages.length % 2, 0);
  assert.deepEqual(pages.flat().map(p => p.id).sort(), expected.flat().map(p => p.id).sort());
  for (const page of pages) {
    const cells = new Set();
    for (const { x, y, w, h } of page) {
      assert.ok(x >= 0 && y >= 0 && x + w <= COLS && y + h <= ROWS);
      for (let row = y; row < y + h; row++) {
        for (let col = x; col < x + w; col++) {
          const cell = row * COLS + col;
          assert.ok(!cells.has(cell));
          cells.add(cell);
        }
      }
    }
  }
}

test("move onto an occupied slot swaps photos without changing the original", () => {
  const [first, second] = initialAlbum[0];
  const moved = place(initialAlbum, fit(first, 0, 5), 0);
  check(moved, initialAlbum);
  assert.equal(moved[0].find(p => p.id === second.id).y, 0);
  assert.equal(second.y, 3);
});

test("full-page resize reflows displaced pictures across spreads", () => {
  const full = [...initialAlbum.slice(0, 3), [{...initialAlbum[1][0], id: "extra"}]];
  const resized = place(full, {...full[0][0], h: 6}, 0);
  check(resized, full);
  assert.equal(resized.length, 6);
  assert.equal(resized[0].length, 1);
});

test("moving a portrait between pages and inserting into remaining space", () => {
  const portrait = initialAlbum[1][0];
  const moved = place(initialAlbum, portrait, 2);
  check(moved, initialAlbum);
  const extra = {...portrait, id: "new", w: 1, h: 2};
  const result = insert(moved, extra, 2);
  check(result.album, [...initialAlbum, [extra]]);
  assert.equal(result.index, 3);
});

test("the plus skips occupied cells including partial coverage and hides on full pages", () => {
  assert.equal(firstEmpty(initialAlbum[0]), undefined);
  assert.deepEqual(firstEmpty([]), { x: 0, y: 0, w: 1, h: 1 });
  const crop = resizeFromCorner(initialAlbum[0][0], -2.6, -1.5);
  assert.deepEqual(firstEmpty([crop]), { x: 2, y: 0, w: 1, h: 1 });
  const result = insert([[crop], []], { id: "new", w: 1, h: 1 }, 0);
  assert.deepEqual(result.album[0][1], { id: "new", ...firstEmpty([crop]) });
  assert.equal(firstEmpty(result.album[0]).x, 3);
});

test("corner resize allows custom ratios and clamps at 1×1 and page bounds", () => {
  const item = { x: 1, y: 2, w: 2, h: 2 };
  assert.deepEqual(resizeFromCorner(item, -5, -5), { ...item, w: 1, h: 1 });
  assert.deepEqual(resizeFromCorner(item, 10, 10), { ...item, w: 3, h: 4 });
  assert.deepEqual(resizeFromCorner(item, .43, .95), { ...item, w: 2.43, h: 3 });
});

test("deleting one page preserves order and pads only the 3D book", () => {
  const pages = deletePage(initialAlbum, 1);
  assert.deepEqual(pages, [initialAlbum[0], initialAlbum[2], initialAlbum[3]]);
  const sheets = bookSheets(pages);
  assert.deepEqual(sheets, [
    { front: "book-cover", back: pages[0] },
    { front: pages[1], back: pages[2] },
    { front: [], back: "book-back" },
  ]);
  assert.equal(pages.length, 3);
  assert.equal(initialAlbum.length, 4);
  assert.equal(bookSheets(deletePage(pages, 2)).length, 2);
});

test("deleting the only page leaves a usable blank page", () => {
  const remaining = deletePage([initialAlbum[0]], 0);
  assert.deepEqual(remaining, [[]]);
  assert.equal(bookSheets(remaining).at(-1).back, "book-back");
});

test("text wraps words and long strings, keeping manual lines and graphemes", async () => {
  const { wrapLines } = await import("../src/text.js");
  const measure = value => [...value].length;
  assert.deepEqual(wrapLines("Our first trip\n\n123456789", 5, measure),
    ["Our", "first", "trip", "", "12345", "6789"]);
  assert.deepEqual(wrapLines("Our first trip", 10, measure), ["Our first", "trip"]);
  assert.deepEqual(wrapLines("A💗B", 1, measure), ["A", "💗", "B"]);
});
