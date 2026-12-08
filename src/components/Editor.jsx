import { BlockContent } from "./BlockContent";
import { flushSync } from "react-dom";
import { useAtom } from "jotai";
import { useEffect, useRef, useState } from "react";
import { albumAtom } from "../state";
import { COLS, ROWS, deletePage, firstEmpty, fit, insert, place, rect, resizeFromCorner } from "../album";
import { importPhoto, isShared, pushAlbum, saveAlbum } from "../storage";

function position(photo) {
  return Object.fromEntries(Object.entries(rect(photo)).map(([k, v]) => [k, v * 100 + "%"]));
}

const range = n => Array.from({ length: n }, (_, i) => i);
const clamp = (value, max) => Math.max(0, Math.min(value, max));

export function Editor({ spread, close }) {
  const [saved, publish] = useAtom(albumAtom);
  const [album, setAlbum] = useState(saved);
  const [saveFailed, setSaveFailed] = useState(false);
  const first = clamp((spread - 1) * 2, album.length - (album.length % 2 || 2));
  const [index, setIndex] = useState(first);
  const [id, select] = useState(album[first][0]?.id);
  const [history, setHistory] = useState([]);
  const [drag, setDrag] = useState(null);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const board = useRef();
  const textInput = useRef();
  const [inlineId, setInlineId] = useState(null);
  const inlineInput = useRef();
  const typing = useRef(false);
  const input = useRef();
  const fromCell = useRef(false);
  const dialog = useRef();
  const confirmation = useRef();
  const timer = useRef();
  const current = album[index];
  const selected = current.find(p => p.id === id);

  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    return () => { clearTimeout(timer.current); modal.close(); };
  }, []);

  useEffect(() => {
    if (isShared()) pushAlbum(album);
  }, [album]);

  useEffect(() => {
    if (!isShared() || JSON.stringify(saved) === JSON.stringify(album)) return;
    setAlbum(saved);
    setDrag(d => d && d.page < saved.length ? d : null);
    if (index >= saved.length) go(saved.length - 1, saved);
  }, [saved]);

  useEffect(() => {
    dialog.current.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [index]);

  useEffect(() => {
    if (!inlineId) return;
    const viewport = window.visualViewport;
    const reveal = () => inlineInput.current?.scrollIntoView({ block: "nearest" });
    viewport?.addEventListener("resize", reveal);
    return () => viewport?.removeEventListener("resize", reveal);
  }, [inlineId]);

  function go(i, pages = album, focus = pages[i][0]?.id) {
    setInlineId(null);
    typing.current = false;
    setIndex(i);
    select(focus);
  }

  function commit(pages, i, focus) {
    setHistory(prev => [...prev.slice(-19), { album, index, id }]);
    setAlbum(pages);
    go(i, pages, focus);
    setError("");
  }

  function undo() {
    const last = history.at(-1);
    setHistory(history.slice(0, -1));
    setAlbum(last.album);
    go(last.index, last.album, last.id);
    setError("");
  }

  async function done() {
    if (busy) return;
    setBusy(true);
    try {
      await saveAlbum(album);
      publish(album);
      close(index);
    } catch {
      setBusy(false);
      setSaveFailed(true);
      setError(isShared() ? "Couldn’t save the shared album. Check the connection and try again."
        : "Couldn’t save to this browser. Check available storage and try again.");
    }
  }

  async function downloadSite() {
    setError("");
    setBusy(true);
    setExporting(true);
    try {
      const { exportAlbum } = await import("../exportAlbum");
      await exportAlbum(album);
    } catch (error) {
      console.error(error);
      setError("Export failed. Check the connection and try again.");
    } finally {
      setBusy(false);
      setExporting(false);
    }
  }

  function pickPhotos(inCell) {
    fromCell.current = inCell;
    input.current.click();
  }

  async function add(files) {
    if (!files.length) return;
    setBusy(true);
    let pages = album, i = index, last;
    const failed = [];
    for (const file of files) {
      try {
        const photo = await importPhoto(file);        const item = fromCell.current ? { ...photo, w: 1, h: 1 } : photo;
        const result = insert(pages, item, i);
        pages = result.album;
        i = result.index;
        last = photo.id;
      } catch {
        failed.push(file.name);
      }
    }
    if (last) commit(pages, i, last);
    if (failed.length) setError("Couldn’t open " + failed.join(", ") + ". Try JPEG, PNG or WebP.");
    setBusy(false);
  }

  function focusText(block) {
    if (!window.matchMedia("(max-width: 760px), (max-height: 500px) and (pointer: coarse)").matches) {
      textInput.current?.focus();
      return;
    }
    // iOS needs focus inside the tap event to open the software keyboard.
    flushSync(() => {
      select(block.id);
      setInlineId(block.id);
    });
    const input = inlineInput.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(block.text.length, block.text.length);
  }

  function addText() {
    const item = { type: "text", text: "", id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
      x: 0, y: 0, w: 2, h: 1 };
    let result = insert(album, item, index);
    if (result.index !== index && firstEmpty(current)) {
      result = insert(album, { ...item, w: 1 }, index);
    }
    flushSync(() => commit(result.album, result.index, item.id));
    focusText(item);
  }

  function editText(text) {
    if (!typing.current) {
      setHistory(prev => [...prev.slice(-19), { album, index, id }]);
      typing.current = true;
    }
    setAlbum(album.map((page, i) => i === index
      ? page.map(item => item.id === id ? { ...item, text } : item) : page));
  }

  function resize(w, h) {
    const item = fit({ ...selected, w, h }, selected.x, selected.y);
    commit(place(album, item, index), index, id);
  }

  function removePage() {
    const pages = deletePage(album, index);
    commit(pages, Math.min(index, pages.length - 1));
  }

  function remove(photoId) {
    commit(album.map((page, i) => i === index
      ? page.filter(p => p.id !== photoId) : page), index, photoId === id ? undefined : id);
  }

  function start(e, photo, resizing = false) {
    if (busy || !e.isPrimary || e.button !== 0) return;
    board.current.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    select(photo.id);
    setDrag({ photo, resizing, page: index, startX: e.clientX, startY: e.clientY,
      dx: e.clientX - box.left, dy: e.clientY - box.top });
  }

  function move(e) {
    if (!drag || !e.isPrimary) return;
    const { clientX: x, clientY: y } = e;
    if (!drag.active && Math.hypot(x - drag.startX, y - drag.startY) < 5) return;
    const r = board.current.getBoundingClientRect();
    const corner = rect({ x: 0, y: 0, w: 1, h: 1 });
    const step = rect({ x: 1, y: 1, w: 1, h: 1 });
    if (drag.resizing) {
      const item = resizeFromCorner(drag.photo,
        (x - drag.startX) / (r.width * (step.left - corner.left)),
        (y - drag.startY) / (r.height * (step.top - corner.top)));
      setDrag({ ...drag, active: true, item });
      return;
    }
    const item = fit(drag.photo,
      Math.round(((x - drag.dx - r.left) / r.width - corner.left) / (step.left - corner.left)),
      Math.round(((y - drag.dy - r.top) / r.height - corner.top) / (step.top - corner.top)));
    const thumb = document.elementFromPoint(x, y)?.closest("[data-page]");
    const inside = y >= r.top && y <= r.bottom;
    const direction = !inside ? 0 : x < r.left + 16 ? -1 : x > r.right - 16 ? 1 : 0;
    const edge = clamp(drag.page + direction, album.length - 1);
    if (edge !== drag.edge) {
      clearTimeout(timer.current);
      if (edge !== drag.page) {
        timer.current = setTimeout(() => {
          setDrag(d => d && { ...d, page: edge, edge });
        }, 550);
      }
    }
    setDrag({ ...drag, active: true, item, edge, x, y,
      thumb: thumb ? Number(thumb.dataset.page) : null,
      inside: inside && x >= r.left - 45 && x <= r.right + 45 });
  }

  function finish(e) {
    if (!e.isPrimary) return;
    clearTimeout(timer.current);
    if (drag && !drag.active && !drag.resizing && drag.photo.type === "text" && e.type === "pointerup") {
      focusText(drag.photo);
    }
    if (drag?.active && e.type === "pointerup") {
      if (drag.resizing) {
        if (drag.item.w !== drag.photo.w || drag.item.h !== drag.photo.h) {
          commit(place(album, drag.item, index), index, drag.photo.id);
        }
      } else if (drag.thumb !== null) {
        if (drag.thumb !== index) commit(place(album, drag.photo, drag.thumb, false), drag.thumb, id);
      } else if (drag.inside) {
        commit(place(album, drag.item, drag.page), drag.page, id);
      }
    }
    setDrag(null);
  }

  const shown = drag?.page ?? index;
  const freeCell = firstEmpty(album[shown]);
  const preview = drag?.resizing ? drag.item : null;
  return (
    <dialog className="editor" ref={dialog} aria-label="Album settings"
      onCancel={e => { e.preventDefault(); done(); }}>
      <header>
        <h1>Edit album</h1>
        <button disabled={busy || !history.length} onClick={undo}>↶ Undo</button>
        <button className="add" disabled={busy} onClick={() => pickPhotos(false)}>{busy ? "Working…" : "＋ Add photos"}</button>
        <button className="add" disabled={busy} onClick={addText}>＋ Add text</button>
        <input hidden type="file" multiple accept="image/*,.heic,.heif" ref={input}
          onChange={e => { add(Array.from(e.target.files)); e.target.value = ""; }} />
        <button className="primary" disabled={busy} onClick={done}>Done</button>
      </header>
      <div className="workspace">
        <section className="stage">
          <div className="paper" ref={board} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}>
            {range(ROWS * COLS).map(i => <span className="cell" key={i}
              style={position({ x: i % COLS, y: Math.floor(i / COLS), w: 1, h: 1 })} />)}
            {album[shown].map((photo, i) => (
              <div key={photo.id} className="frame" data-type={photo.type} data-resizing={preview?.id === photo.id}
                style={position(preview?.id === photo.id ? preview : photo)}>
              <button aria-label={photo.type === "text" ? `Text ${i + 1}: ${photo.text}` : `Photo ${i + 1}`}
                className="tile" data-type={photo.type} aria-pressed={id === photo.id}
                onPointerDown={e => start(e, photo)} onClick={e => {
                  select(photo.id);
                  if (photo.type === "text" && e.detail === 0) focusText(photo);
                }}
                onKeyDown={e => {
                  const delta = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] }[e.key];
                  if (!delta || busy) return;
                  e.preventDefault();
                  commit(place(album, fit(photo, photo.x + delta[0], photo.y + delta[1]), index), index, photo.id);
                }}>
                <BlockContent block={preview?.id === photo.id ? preview : photo} />
                {photo.type === "text" && !photo.text && <span className="placeholder">Aa</span>}
              </button>
              {inlineId === photo.id && <textarea
                className="inline-text" ref={inlineInput} aria-label="Edit text on page"
                value={photo.text} maxLength={2000} placeholder="Type here"
                onChange={e => editText(e.target.value)}
                onBlur={() => { typing.current = false; setInlineId(null); }}
                onKeyDown={e => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
              />}
              <button className="corner minus" disabled={busy} aria-label={`Remove ${photo.type || "photo"} ${i + 1}`}
                onClick={() => remove(photo.id)}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg>
              </button>
              <button className="corner resize" disabled={busy} aria-label={`Resize ${photo.type || "photo"} ${i + 1}`}
                title="Drag to resize" onPointerDown={e => start(e, photo, true)}
                onKeyDown={e => {
                  const delta = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] }[e.key];
                  if (!delta) return;
                  e.preventDefault();
                  commit(place(album, resizeFromCorner(photo, ...delta), index), index, photo.id);
                }}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12l8-8m-3 9 4-4"/></svg>
              </button>
              </div>
            ))}
            {freeCell && !drag?.active && <button className="add-cell" disabled={busy}
              style={position(freeCell)} aria-label="Add photo here" title="Add photo here"
              onClick={() => pickPhotos(true)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>
            </button>}
            {drag?.active && drag.inside && <div className="target" style={position(drag.item)} />}
          </div>
          <div className="pager">
            <button aria-label="Previous page" disabled={busy || index === 0} onClick={() => go(index - 1)}>‹</button>
            <span aria-live="polite">Page {shown + 1} of {album.length}</span>
            <button aria-label="Next page" disabled={busy || index === album.length - 1} onClick={() => go(index + 1)}>›</button>
            <button className="delete-page" disabled={busy || !!drag || (album.length === 1 && !current.length)}
              onClick={() => current.length ? confirmation.current.showModal() : removePage()}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>
              </svg>
              Delete page
            </button>
          </div>
          <nav aria-label="Album pages">
            {album.map((page, i) => (
              <button key={i} data-page={i} disabled={busy} onClick={() => go(i)}
                className={drag?.thumb === i ? "hovered" : ""} aria-label={`Page ${i + 1}`}
                aria-current={shown === i ? "page" : undefined}>
                {page.map(p => <BlockContent key={p.id} block={p} style={position(p)} />)}
              </button>
            ))}
            <button title="Add page" aria-label="Add page" disabled={busy}
              onClick={() => commit([...album, []], album.length)}>＋</button>
          </nav>
        </section>
        <div className="inspector">
        <fieldset disabled={busy}>
          {selected?.type === "text" ? <label className="text-label">Text
            <textarea ref={textInput} key={id} value={selected.text} rows={3}
              placeholder="Write a message…" maxLength={2000}
              onChange={e => editText(e.target.value)} onBlur={() => { typing.current = false; }} />
          </label> : <h2>{selected ? "Photo size" : "Empty page"}</h2>}
          {selected ? <>
            <div className="sizes">
              <label>Rows<select value={selected.h} onChange={e => resize(selected.w, +e.target.value)}>
                {!Number.isInteger(selected.h) && <option>{selected.h}</option>}
                {range(ROWS + 1).slice(1).map(n => <option key={n}>{n}</option>)}
              </select></label>
              <label>Columns<select value={selected.w} onChange={e => resize(+e.target.value, selected.h)}>
                {!Number.isInteger(selected.w) && <option>{selected.w}</option>}
                {range(COLS + 1).slice(1).map(n => <option key={n}>{n}</option>)}
              </select></label>
            </div>
            <div className="choices">
              {[[1,1],selected.portrait ? [2,1] : [1,2],[2,2],[2,4],[3,4],[6,4]].map(([h,w]) =>
                <button key={h + "-" + w} aria-pressed={selected.w === w && selected.h === h}
                  onClick={() => resize(w,h)}>{h === 6 ? "Full page" : h + "×" + w}</button>)}
            </div>
            <label className="destination">Move to
              <select value={index} onChange={e => {
                const i = +e.target.value;
                commit(place(album, selected, i, false), i, id);
              }}>
                {album.map((_, i) => <option key={i} value={i}>Page {i + 1}</option>)}
                <option value={album.length}>New page</option>
              </select>
            </label>
            <button className="remove" onClick={() => remove(id)}>Remove {selected.type || "photo"}</button>
          </> : <p>Add photos or text, or drag a block here from another page.</p>}
          <p className="hint">Drag a block to move it or its lower-right corner to resize. Hold at an edge to turn the page.</p>
        </fieldset>
          <div className="export-row">
            <p className="local">{isShared() ? "Changes appear for everyone instantly." : "Done saves to this browser."}</p>
            <button className="export-site" disabled={busy} onClick={downloadSite} title="Download this site with its photos and text">
              {exporting ? "Preparing ZIP…" : "Export for Vercel ↓"}
            </button>
          </div>
          {saveFailed && <button onClick={() => { publish(album); close(index); }}>Continue without saving</button>}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
      <dialog ref={confirmation} className="confirm-page" aria-labelledby="delete-title"
        aria-describedby="delete-description" onCancel={e => e.stopPropagation()}>
        <h2 id="delete-title">Delete page {index + 1}?</h2>
        <p id="delete-description">
          This removes {current.length === 1 ? "1 block" : `${current.length} blocks`} from the album.
          {album.length === 1 && " A blank page will remain."} You can undo this before tapping Done.
        </p>
        <div>
          <button onClick={() => confirmation.current.close()}>Cancel</button>
          <button className="primary" onClick={() => { confirmation.current.close(); removePage(); }}>
            Delete page
          </button>
        </div>
      </dialog>
      {drag?.active && !drag.resizing && <BlockContent className="ghost" block={drag.photo}
        style={{ left: drag.x - drag.dx, top: drag.y - drag.dy,
          width: rect(drag.photo).width * board.current.clientWidth,
          height: rect(drag.photo).height * board.current.clientHeight }} />}
    </dialog>
  );
}
