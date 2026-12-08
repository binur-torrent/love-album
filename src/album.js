export const COLS = 4;
export const ROWS = 6;
export const PAPER = "#fdfbf7";
export const inset = 0.055;
export const gap = 0.018;
const aspect = 1.71 / 1.28;

// Normalized page coordinates shared by the editor and the printed textures.
export function rect({ x, y, w, h }) {
  const dx = (1 - 2 * inset + gap) / COLS;
  const dy = (1 - (2 * inset - gap) / aspect) / ROWS;
  return {
    left: inset + x * dx, top: inset / aspect + y * dy,
    width: w * dx - gap, height: h * dy - gap / aspect,
  };
}

function photo(id, y = 0, portrait = false) {
  return { id, src: '/album/' + id + '.jpg', portrait, x: 0, y, w: 4, h: portrait ? 6 : 3 };
}
export const initialAlbum = [
  [photo('0845'), photo('1907', 3)],
  [photo('3284', 0, true)],
  [photo('1460'), photo('1865', 3)],
  [],
];

export function deletePage(album, index) {
  const remaining = album.filter((_, i) => i !== index);
  return remaining.length ? remaining : [[]];
}

export function bookSheets(album) {
  // Only the physical book needs a facing page for the last odd page.
  const faces = ["book-cover", ...album];
  if (album.length % 2) faces.push([]);
  faces.push("book-back");
  return Array.from({ length: faces.length / 2 }, (_, i) => ({
    front: faces[i * 2], back: faces[i * 2 + 1],
  }));
}

function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w &&
    a.y < b.y + b.h && b.y < a.y + a.h;
}

export function fit(item, x, y) {
  return { ...item, x: Math.max(0, Math.min(x, COLS - Math.ceil(item.w))),
    y: Math.max(0, Math.min(y, ROWS - Math.ceil(item.h))) };
}

function vacant(page, item) {
  for (let y = 0; y <= ROWS - item.h; y++) {
    for (let x = 0; x <= COLS - item.w; x++) {
      const candidate = { ...item, x, y };
      if (!page.some(other => overlaps(candidate, other))) return candidate;
    }
  }
}

export function firstEmpty(page) {
  return vacant(page, { w: 1, h: 1 });
}

// Keep the top-left corner fixed. Snap near grid lines, but allow custom crops.
export function resizeFromCorner(photo, dx, dy) {
  function span(value, max) {
    const size = Math.max(1, Math.min(value, max));
    const nearest = Math.round(size);
    return Math.abs(size - nearest) < 0.12 ? nearest : Number(size.toFixed(2));
  }
  return { ...photo, w: span(photo.w + dx, COLS - photo.x),
    h: span(photo.h + dy, ROWS - photo.y) };
}

// Prefer the original slot for a swap. If resizing displaces several
// pictures, fill available holes in reading order, adding spreads as needed.
export function place(album, item, target, exact = true) {
  const source = album.findIndex(page => page.some(p => p.id === item.id));
  const old = album[source]?.find(p => p.id === item.id);
  const pages = album.map(page => page.filter(p => p.id !== item.id));
  if (target >= pages.length) pages.push([], []);
  const next = (!exact && vacant(pages[target], item)) || item;
  const displaced = pages[target].filter(p => overlaps(next, p));
  pages[target] = [...pages[target].filter(p => !overlaps(next, p)), next];
  for (const p of displaced) {
    if (old) {
      const swap = fit(p, old.x, old.y);
      if (!pages[source].some(other => overlaps(swap, other))) {
        pages[source].push(swap);
        continue;
      }
    }
    for (let i = target; ; i++) {
      if (i === pages.length) pages.push([], []);
      const slot = vacant(pages[i], p);
      if (slot) {
        pages[i].push(slot);
        break;
      }
    }
  }
  return pages;
}

export function insert(album, photo, start) {
  for (let i = start; i <= album.length; i++) {
    const slot = vacant(album[i] || [], photo);
    if (slot) return { album: place(album, slot, i), index: i };
  }
}
