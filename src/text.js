import { rect } from "./album.js";

// Use the same coordinates for the editor, drag preview and printed page.
export function textBox(block) {
  const { width, height } = rect(block);
  return { width: Math.round(width * 1200), height: Math.round(height * 1200 * 1.71 / 1.28) };
}

const segmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

export function wrapLines(text, width, measure) {
  const lines = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (measure(next) <= width) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      if (measure(word) <= width) {
        line = word;
        continue;
      }
      const characters = segmenter ? segmenter.segment(word) : word;
      for (const entry of characters) {
        const char = entry.segment ?? entry;
        if (line && measure(line + char) > width) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export function drawText(ctx, block, x = 0, y = 0) {
  const { width, height } = textBox(block);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  ctx.fillStyle = "#402133";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const available = width - 32;
  function layout(size) {
    ctx.font = size + 'px "Adlery Blockletter", "Adlery Pro Blockletter", Neucha, sans-serif';
    const measure = str => {
      const m = ctx.measureText(str);
      return Math.max(m.width, 2 * m.actualBoundingBoxLeft, 2 * m.actualBoundingBoxRight);
    };
    const lines = wrapLines(block.text, available, measure);
    let ascent = size * 0.86, descent = size * 0.24;
    for (const line of lines) {
      const m = ctx.measureText(line);
      ascent = Math.max(ascent, m.actualBoundingBoxAscent);
      descent = Math.max(descent, m.actualBoundingBoxDescent);
    }
    const step = ascent + descent + size * 0.13;
    return { lines, step, ascent, total: lines.length * step };
  }

  // Keep the normal lettering size until wrapping exhausts the available rows.
  let size = 58;
  let result = layout(size);
  if (result.total > height - 32) {
    let lo = 0, hi = size;
    for (let i = 0; i < 10; i++) {
      const mid = (lo + hi) / 2;
      if (layout(mid).total <= height - 32) lo = mid;
      else hi = mid;
    }
    size = Math.max(lo, 0.1);
    result = layout(size);
  }
  const { lines, step, ascent, total } = result;
  const scale = Math.min(1, (height - 32) / total);
  ctx.translate(width / 2, (height - total * scale) / 2);
  ctx.scale(1, scale);
  lines.forEach((line, i) => ctx.fillText(line, 0, ascent + i * step, available));
  ctx.restore();
}
