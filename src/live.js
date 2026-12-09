import { createClient } from "@supabase/supabase-js";

const me = crypto.getRandomValues(new Uint32Array(4)).join("-");

function withTimeout(promise, ms = 8000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Supabase connection timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function connect(url, key, fallback, { onAlbum, onBackground }) {
  const supabase = createClient(url, key);
  const albums = () => supabase.from("album");

  let { data, error } = await withTimeout(albums().select("pages, background").eq("id", 1).maybeSingle());
  if (error?.code === "42703") {
    console.warn("Run supabase/background.sql to enable shared backgrounds");
    ({ data, error } = await withTimeout(albums().select("pages").eq("id", 1).maybeSingle()));
  }
  if (error) throw error;
  let album = data?.pages;
  if (!album) {
    album = fallback;
    const { error } = await withTimeout(albums().insert({ id: 1, pages: album, updated_by: me }));
    if (error && error.code !== "23505") throw error;
  }

  supabase.channel("album")
    .on("postgres_changes", { event: "*", schema: "public", table: "album", filter: "id=eq.1" }, ({ new: row }) => {
      if (!row) return;
      onBackground(row.background);
      // Our own saves echo back; applying them could undo newer local keystrokes.
      if (row.pages && row.updated_by !== me) onAlbum(row.pages);
    })
    .subscribe();

  let pending = null;
  let timer;
  async function flush() {
    clearTimeout(timer);
    if (!pending) return;
    const pages = pending;
    pending = null;
    const { error } = await albums().update({ pages, updated_by: me, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) throw error;
  }
  document.addEventListener("visibilitychange", () => document.hidden && flush().catch(console.error));

  const bucket = () => supabase.storage.from("photos");
  async function upload(path, blob) {
    const { error } = await bucket().upload(path, blob, { contentType: "image/jpeg" });
    if (error) throw error;
    return bucket().getPublicUrl(path).data.publicUrl;
  }
  return {
    album,
    background: data?.background ?? null,
    push(pages) {
      pending = pages;
      clearTimeout(timer);
      timer = setTimeout(() => flush().catch(console.error), 250);
    },
    flush,
    upload,
    async setBackground(value) {
      const { data: row, error } = await albums().select("background").eq("id", 1).single();
      if (error) throw error;
      const { error: saveError } = await albums().update({ background: value, updated_by: me }).eq("id", 1);
      if (saveError) throw saveError;
      const old = row.background?.split("/object/public/photos/")[1];
      if (old?.startsWith("backgrounds/") && row.background !== value) {
        const { error } = await bucket().remove([old]);
        if (error) console.warn("Old background not deleted", error);
      }
    },
  };
}
