import { createClient } from "@supabase/supabase-js";

const me = crypto.getRandomValues(new Uint32Array(4)).join("-");

function withTimeout(promise, ms = 8000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Supabase connection timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function connect(url, key, fallback, onChange) {
  const supabase = createClient(url, key);
  const albums = () => supabase.from("album");

  const { data, error } = await withTimeout(albums().select("pages").eq("id", 1).maybeSingle());
  if (error) throw error;
  let album = data?.pages;
  if (!album) {
    album = fallback;
    const { error } = await withTimeout(albums().insert({ id: 1, pages: album, updated_by: me }));
    if (error && error.code !== "23505") throw error;
  }

  supabase.channel("album")
    .on("postgres_changes", { event: "*", schema: "public", table: "album", filter: "id=eq.1" }, ({ new: row }) => {
      // Our own saves echo back; applying them could undo newer local keystrokes.
      if (row?.pages && row.updated_by !== me) onChange(row.pages);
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

  return {
    album,
    push(pages) {
      pending = pages;
      clearTimeout(timer);
      timer = setTimeout(() => flush().catch(console.error), 250);
    },
    flush,
    async upload(path, blob) {
      const bucket = supabase.storage.from("photos");
      const { error } = await bucket.upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      return bucket.getPublicUrl(path).data.publicUrl;
    },
  };
}
