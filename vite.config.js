import { defineConfig, build } from "vite";
import react from "@vitejs/plugin-react";
import { strToU8, zipSync } from "fflate";
import { initialAlbum } from "./src/album.js";

function albumExport() {
  return {
    name: "album-export",
    // The browser adds the current album and photos. Nothing is uploaded.
    configureServer(server) {
      server.middlewares.use("/__album-shell.zip", async (req, res, next) => {
        if (req.method !== "GET" || req.headers["x-album-export"] !== "1") return next();
        try {
          const { output } = await build({
            build: { write: false }, publicDir: false, logLevel: "error",
          });
          const files = {};
          for (const item of output) {
            if (item.fileName === "album.json") continue;
            const data = item.type === "chunk" ? item.code : item.source;
            files[item.fileName] = typeof data === "string" ? strToU8(data) : data;
          }
          res.setHeader("Content-Type", "application/zip");
          res.end(Buffer.from(zipSync(files, { level: 0 })));
        } catch (error) {
          next(error);
        }
      });
    },
    enforce: "post",
    generateBundle(_, bundle) {
      const files = Object.keys(bundle);
      this.emitFile({ type: "asset", fileName: "site-files.json", source: JSON.stringify(files) });
      this.emitFile({ type: "asset", fileName: "album.json", source: JSON.stringify(initialAlbum) });
    },
  };
}

export default defineConfig({ plugins: [react(), albumExport()] });
