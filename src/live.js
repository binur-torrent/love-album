import { createClient, LiveList, LiveObject } from "@liveblocks/client";

const toLive = album => new LiveList(album.map(page => new LiveList(page.map(item => new LiveObject(item)))));

export async function connect(publicApiKey, fallback, onChange) {
  const client = createClient({ publicApiKey });
  const { room } = client.enterRoom("album", {
    initialPresence: {},
    initialStorage: () => ({ pages: toLive(fallback) }),
  });
  const { root } = await room.getStorage();
  const pages = root.get("pages");
  room.subscribe(pages, () => onChange(pages.toJSON()), { isDeep: true });
  return {
    album: pages.toJSON(),
    push: album => room.batch(() => reconcile(pages, album)),
  };
}

// Only changed fields become operations, so simultaneous edits to different blocks merge.
function reconcile(pages, album) {
  while (pages.length > album.length) pages.delete(pages.length - 1);
  album.forEach((page, i) => {
    const list = pages.get(i);
    if (!list) return pages.push(new LiveList(page.map(item => new LiveObject(item))));
    const ids = new Set(page.map(item => item.id));
    for (let j = list.length - 1; j >= 0; j--) {
      if (!ids.has(list.get(j).get("id"))) list.delete(j);
    }
    page.forEach((item, j) => {
      const at = list.map(live => live.get("id")).indexOf(item.id);
      if (at === -1) return list.insert(new LiveObject(item), Math.min(j, list.length));
      if (at !== j && j < list.length) list.move(at, j);
      const live = list.get(j);
      const current = live.toJSON();
      const patch = Object.fromEntries(Object.entries(item).filter(([k, v]) => current[k] !== v));
      if (Object.keys(patch).length) live.update(patch);
      for (const key of Object.keys(current)) if (!(key in item)) live.delete(key);
    });
  });
}
