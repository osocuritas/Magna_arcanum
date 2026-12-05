import type { IncomingMessage } from "node:http";
import type { Plugin } from "vite";
import { defaultLibraryRoot, handleLibraryRequest } from "./libraryDisk.ts";

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export function granLibraryPlugin(): Plugin {
  const root = defaultLibraryRoot();
  return {
    name: "gran-library",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://gran.local");
        if (!url.pathname.startsWith("/__gran")) {
          next();
          return;
        }
        void readBody(req)
          .then((body) => handleLibraryRequest(root, req.method ?? "GET", url, body))
          .then((result) => {
            if (!result) {
              next();
              return;
            }
            res.statusCode = result.status;
            res.setHeader("Content-Type", result.contentType);
            res.end(result.body);
          })
          .catch((error: unknown) => {
            res.statusCode = 500;
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.end(error instanceof Error ? error.message : "No se pudo guardar la biblioteca");
          });
      });
    },
  };
}
