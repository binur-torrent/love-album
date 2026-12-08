import { del, list, put } from "@vercel/blob";

// Every save is a new file, so readers never get a stale CDN copy.
const PREFIX = "album/versions/";
const KEEP = 20;

async function versions() {
  const blobs = [];
  let cursor;
  do {
    const page = await list({ prefix: PREFIX, cursor });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return blobs.sort((a, b) => b.pathname.localeCompare(a.pathname));
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const [latest] = await versions();
      if (!latest) return res.status(204).end();
      const response = await fetch(latest.url);
      if (!response.ok) throw new Error("Album read failed");
      res.setHeader("ETag", JSON.stringify(latest.pathname));
      return res.status(200).json({ version: latest.pathname, album: await response.json() });
    }
    if (req.method === "PUT") {
      const album = req.body;
      if (!Array.isArray(album) || !album.every(Array.isArray)) {
        return res.status(400).json({ error: "Invalid album" });
      }
      const pathname = PREFIX + String(Date.now()).padStart(15, "0") + ".json";
      await put(pathname, JSON.stringify(album), {
        access: "public", contentType: "application/json", addRandomSuffix: false,
      });
      const old = (await versions()).slice(KEEP).map(blob => blob.url);
      if (old.length) await del(old);
      return res.status(200).json({ version: pathname });
    }
    res.setHeader("Allow", "GET, PUT");
    return res.status(405).end();
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Album storage unavailable" });
  }
}
