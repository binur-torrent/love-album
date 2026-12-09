import { initialAlbum } from "./album";

let database;
function open() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("loved-love", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("albums");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

let albumKey = "book";
let live = null;

export async function readAlbum(listeners) {
  let published = initialAlbum;
  if (import.meta.env.PROD) {
    const response = await fetch("/album.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Album unavailable");
    published = await response.json();
    // A new deployment's layout must not be masked by an older local draft.
    const content = new TextEncoder().encode(JSON.stringify(published));
    if (crypto.subtle) {
      const hash = await crypto.subtle.digest("SHA-256", content);
      albumKey = "book-" + Array.from(new Uint8Array(hash)).join("-");
    }
  }
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
  if (url && key) {
    try {
      const { connect } = await import("./live");
      live = await connect(url, key, published, listeners);
      return live.album;
    } catch (error) {
      console.warn("Shared album unavailable", error);
    }
  }
  try {
    return (await readDraft()) ?? published;
  } catch {
    return published;
  }
}

async function readDraft() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction("albums").objectStore("albums").get(albumKey);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const isShared = () => !!live;

export function pushAlbum(album) {
  live?.push(album);
}

export async function saveAlbum(album) {
  if (live) {
    live.push(album);
    return live.flush();
  }
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("albums", "readwrite");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    tx.objectStore("albums").put(album, albumKey);
  });
}

export async function readBackground() {
  if (live) return live.background;
  try {
    const db = await open();
    return await new Promise((resolve, reject) => {
      const request = db.transaction("albums").objectStore("albums").get("background");
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return null;
  }
}

export async function uploadBackground(file) {
  const canvas = await drawImage(file, 2400);
  if (!live) return canvas.toDataURL("image/jpeg", 0.9);
  const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
  return live.upload(`backgrounds/${id}.jpg`, await toBlob(canvas));
}

export async function saveBackground(value) {
  if (live) return live.setBackground(value);
  const db = await open();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("albums", "readwrite");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    tx.objectStore("albums").put(value, "background");
  });
}

const toBlob = canvas => new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));

async function drawImage(file, maxSize) {
  let image;
  try {
    image = await createImageBitmap(file);
  } catch (error) {
    if (!/\.hei[cf]$/i.test(file.name) && !/image\/hei[cf]/.test(file.type)) throw error;
    const { heicTo } = await import("heic-to");
    image = await heicTo({ blob: file, type: "bitmap" });
  }
  try {
    const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    image.close();
  }
}

export async function importPhoto(file) {
  const canvas = await drawImage(file, 1800);
  const portrait = canvas.height > canvas.width;
  const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
  const src = live ? await live.upload(`${id}.jpg`, await toBlob(canvas)) : canvas.toDataURL("image/jpeg", 0.9);
  return { id, src, portrait, w: 2, h: portrait ? 3 : 2, x: 0, y: 0 };
}
