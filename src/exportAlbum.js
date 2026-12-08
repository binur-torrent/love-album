import { strToU8, unzipSync, zipSync } from "fflate";

async function bytes(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error("Missing album asset");
  return new Uint8Array(await response.arrayBuffer());
}

async function siteFiles() {
  if (import.meta.env.DEV) {
    return unzipSync(await bytes("/__album-shell.zip", { headers: { "X-Album-Export": "1" } }));
  }
  const manifest = await fetch("/site-files.json").then(r => r.json());
  const files = { "site-files.json": strToU8(JSON.stringify(manifest)) };
  await Promise.all(manifest.map(async name => { files[name] = await bytes("/" + name); }));
  return files;
}

export async function exportAlbum(album) {
  const files = await siteFiles();
  const sound = "audios/page-flip-01a.mp3";
  files[sound] = await bytes("/" + sound);
  const pages = structuredClone(album);
  for (const item of pages.flat()) {
    if (item.type === "text") continue;
    const name = "album/" + item.id + ".jpg";
    files[name] = await bytes(item.src);
    item.src = "/" + name;
  }
  files["album.json"] = strToU8(JSON.stringify(pages));
  const zip = zipSync(files, { level: 0 });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
  link.download = "lovest-love.zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
