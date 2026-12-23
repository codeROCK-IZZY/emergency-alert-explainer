// Where the reader is, and the alerts in effect there: ZIP code (Census ZCTA points, bundled), street address
// (Census geocoder), or coordinates from the browser; then the NWS API for the time zone and the active alerts.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

export const USER_AGENT = "Heedline/1.0 (https://github.com/codeROCK-IZZY/emergency-alert-explainer)";
export class UserError extends Error {}

let ZIPS;
function zips() {
  if (!ZIPS) {
    ZIPS = new Map();
    const text = gunzipSync(readFileSync(new URL("../data/zcta.csv.gz", import.meta.url))).toString("utf8");
    for (const line of text.split("\n")) {
      const [z, lat, lon] = line.split(",");
      if (z) ZIPS.set(z, [Number(lat), Number(lon)]);
    }
  }
  return ZIPS;
}

/** [lat, lon] inside a ZIP code's area, or a UserError. */
export function zipPoint(zip) {
  const z = String(zip || "").trim();
  if (!/^\d{5}$/.test(z)) throw new UserError("Enter a 5-digit ZIP code.");
  const p = zips().get(z);
  if (!p) throw new UserError(`ZIP code ${z} isn't in the Census list of ZIP areas. PO-box-only ZIP codes aren't in that list. Try a nearby ZIP code or a street address.`);
  return p;
}

const cache = new Map();
async function getJson(url, { ttl = 60_000, accept = "application/geo+json" } = {}) {
  const hit = cache.get(url);
  if (hit && hit.until > Date.now()) return hit.value;
  let res;
  try {
    res = await fetch(url, { headers: { "user-agent": USER_AGENT, accept }, signal: AbortSignal.timeout(9000) });
  } catch {
    throw new Error(`no answer from ${new URL(url).host}`);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  const value = await res.json();
  cache.set(url, { value, until: Date.now() + ttl });
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  return value;
}

/** [lat, lon] for a US street address, from the Census Bureau's geocoder. */
export async function addressPoint(address) {
  const a = String(address || "").trim();
  if (a.length < 5 || a.length > 200) throw new UserError("Enter a street address with city and state, or a ZIP code.");
  const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(a)}&benchmark=Public_AR_Current&format=json`;
  const j = await getJson(url, { ttl: 3600_000, accept: "application/json" });
  const m = j?.result?.addressMatches?.[0];
  if (!m) throw new UserError("The Census geocoder couldn't find that address. Check the spelling, or use a ZIP code.");
  return [m.coordinates.y, m.coordinates.x];
}

export function checkPoint(lat, lon) {
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || la < -90 || la > 90 || lo < -180 || lo > 180) throw new UserError("That location isn't valid.");
  return [Math.round(la * 1e4) / 1e4, Math.round(lo * 1e4) / 1e4];
}

/** The NWS's view of a point: its time zone and nearest place name. */
export async function pointInfo(lat, lon) {
  const j = await getJson(`https://api.weather.gov/points/${lat},${lon}`, { ttl: 86_400_000 });
  if (!j?.properties) throw new UserError("The National Weather Service doesn't cover that location. Heedline works for the US and its territories.");
  const p = j.properties;
  const rel = p.relativeLocation?.properties || {};
  return { timeZone: p.timeZone || "America/New_York", place: [rel.city, rel.state].filter(Boolean).join(", ") };
}

/** CAP properties of every alert in effect at the point. */
export async function activeAlerts(lat, lon) {
  const j = await getJson(`https://api.weather.gov/alerts/active?point=${lat},${lon}`, { ttl: 60_000 });
  return (j?.features || []).map((f) => f.properties).filter((p) => p && p.status === "Actual");
}
