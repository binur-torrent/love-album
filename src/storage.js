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
let shared = false;
let version = null;

async function fetchShared() {
  const response = await fetch("/api/album", { cache: "no-store" });
  if (response.status === 204) return { version: null, album: null };
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Shared album unavailable");
  }
  return response.json();
}

export async function readAlbum() {
  try {
    const result = await fetchShared();
    shared = true;
    version = result.version;
    if (result.album) return result.album;
  } catch {
    shared = false;
  }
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
  if (shared) return published;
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

export const isShared = () => shared;

export function watchAlbum(onChange, interval = 5000) {
  if (!shared) return () => {};
  let stopped = false;
  const check = async () => {
    if (stopped || document.hidden) return;
    try {
      const result = await fetchShared();
      if (!stopped && result.album && result.version !== version) {
        version = result.version;
        onChange(result.album);
      }
    } catch {}
  };
  const timer = setInterval(check, interval);
  document.addEventListener("visibilitychange", check);
  return () => {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
}

export async function saveAlbum(album) {
  if (shared) {
    const response = await fetch("/api/album", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(album),
    });
    if (!response.ok) throw new Error("Shared save failed");
    version = (await response.json()).version;
    return;
  }
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("albums", "readwrite");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    tx.objectStore("albums").put(album, albumKey);
  });
}

export async function importPhoto(file) {
  let image;
  try {
    image = await createImageBitmap(file);
  } catch (error) {
    if (!/\.hei[cf]$/i.test(file.name) && !/image\/hei[cf]/.test(file.type)) throw error;
    const { heicTo } = await import("heic-to");
    image = await heicTo({ blob: file, type: "bitmap" });
  }
  try {
    const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const portrait = image.height > image.width;
    const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
    let src;
    if (shared) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
      const { upload } = await import("@vercel/blob/client");
      src = (await upload(`photos/${id}.jpg`, blob, { access: "public", handleUploadUrl: "/api/upload" })).url;
    } else {
      src = canvas.toDataURL("image/jpeg", 0.9);
    }
    return { id, src, portrait, w: 2, h: portrait ? 3 : 2, x: 0, y: 0 };
  } finally {
    image.close();
  }
}
