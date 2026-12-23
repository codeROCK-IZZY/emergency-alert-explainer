// One request handler for the local server and AWS Lambda: the static page, GET /api/alerts and GET /api/samples.
import { readFileSync, existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { explain, sortAlerts, TEMPLATE_NAMES } from "./explain.js";
import { zipPoint, addressPoint, checkPoint, pointInfo, activeAlerts, UserError } from "./nws.js";

const WEB = fileURLToPath(new URL("./web/", import.meta.url));
const SAMPLES = JSON.parse(readFileSync(new URL("../data/samples.json", import.meta.url), "utf8"));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".txt": "text/plain; charset=utf-8" };
const SECURITY = {
  "content-security-policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "permissions-policy": "geolocation=(self)",
};
const RATE = Number(process.env.HEEDLINE_RATE || 60); // lookups per address per hour
const seen = new Map();

function limited(ip) {
  const now = Date.now();
  const list = (seen.get(ip) || []).filter((t) => t > now - 3600_000);
  if (list.length >= RATE) return true;
  list.push(now);
  seen.set(ip, list);
  if (seen.size > 5000) seen.delete(seen.keys().next().value);
  return false;
}

const json = (status, obj, cache = "no-store") => ({ status, headers: { ...SECURITY, "content-type": "application/json", "cache-control": cache }, body: JSON.stringify(obj) });

let samplesBody;
function samples() {
  samplesBody ??= SAMPLES.map((s) => ({ ...explain(s.alert, { timeZone: s.timeZone, now: null }), sample: true, issued: new Date(s.alert.sent).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: s.timeZone }) }));
  return samplesBody;
}

/** Find the point, then the alerts in effect there. q: URLSearchParams. */
export async function lookup(q) {
  let point;
  if (q.get("zip")) point = zipPoint(q.get("zip"));
  else if (q.get("address")) point = await addressPoint(q.get("address"));
  else if (q.get("lat") && q.get("lon")) point = [q.get("lat"), q.get("lon")];
  else throw new UserError("Enter a ZIP code or an address, or use your location.");
  const [lat, lon] = checkPoint(...point);
  const info = await pointInfo(lat, lon);
  const alerts = sortAlerts((await activeAlerts(lat, lon)).map((p) => explain(p, { timeZone: info.timeZone })));
  return { place: info.place, timeZone: info.timeZone, alerts, checked: new Date().toISOString() };
}

/** req: { method, path, query (string), ip } -> { status, headers, body (string | Buffer) } */
export async function handle(req) {
  if (req.path === "/api/samples") return json(200, { alerts: samples(), templates: TEMPLATE_NAMES }, "public, max-age=300");
  if (req.path === "/api/alerts") {
    if (req.method !== "GET") return json(405, { error: "Use GET." });
    if (limited(req.ip || "?")) return json(429, { error: `That's ${RATE} lookups from your address this hour, the limit for this free demo. For alerts right now, go to weather.gov.` });
    try {
      return json(200, await lookup(new URLSearchParams(req.query || "")));
    } catch (e) {
      if (e instanceof UserError) return json(422, { error: e.message });
      console.error(e.message);
      return json(502, { error: `Couldn't reach the weather service (${e.message}). Try again in a minute, or go to weather.gov.` });
    }
  }
  if (req.method !== "GET" && req.method !== "HEAD") return json(405, { error: "Not allowed." });
  const p = req.path === "/" ? "/index.html" : req.path;
  let file;
  try { file = normalize(join(WEB, decodeURIComponent(p))); } catch { file = ""; }
  if (!file.startsWith(normalize(WEB)) || !existsSync(file) || !TYPES[extname(file)]) return { status: 404, headers: { ...SECURITY, "content-type": "text/plain" }, body: "Not found" };
  const cache = extname(file) === ".woff2" ? "public, max-age=31536000, immutable" : "public, max-age=300";
  return { status: 200, headers: { ...SECURITY, "content-type": TYPES[extname(file)], "cache-control": cache }, body: readFileSync(file) };
}
