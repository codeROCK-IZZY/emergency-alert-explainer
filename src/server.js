// Local server: npm run serve, then open http://localhost:8788
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { handle } from "./http.js";

export function serve(port = Number(process.env.PORT || 8788)) {
  const server = createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    const out = await handle({ method: req.method, path: u.pathname, query: u.search.slice(1), ip: req.socket.remoteAddress });
    res.writeHead(out.status, out.headers);
    res.end(req.method === "HEAD" ? undefined : out.body);
  });
  server.listen(port, "127.0.0.1", () => console.log(`Heedline on http://localhost:${port}`));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) serve();
