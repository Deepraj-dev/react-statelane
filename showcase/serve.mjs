import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const directory = fileURLToPath(new URL("./out", import.meta.url));
const port = Number(process.env.REACT_STATELANE_SHOWCASE_PORT ?? 4318);
const mime = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".png", "image/png"],
  [".txt", "text/plain; charset=utf-8"],
  [".woff2", "font/woff2"],
  [".woff", "font/woff"],
]);

await stat(resolve(directory, "index.html")).catch(() => {
  throw new Error("Run npm run showcase:build before starting the preview.");
});

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const path = resolve(directory, pathname.endsWith("/") ? `.${pathname}index.html` : `.${pathname}`);
    if (!path.startsWith(directory + sep) || !(await stat(path)).isFile()) {
      throw new Error("Not found");
    }
    response.writeHead(200, { "Content-Type": mime.get(extname(path)) ?? "application/octet-stream" });
    if (request.method === "HEAD") response.end();
    else createReadStream(path).on("error", () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Local: http://127.0.0.1:${port}`);
});
