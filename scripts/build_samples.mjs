// Pick the demo's sample alerts out of the December 2026 snapshot: data/samples.json.
//   node scripts/build_samples.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const snap = JSON.parse(gunzipSync(readFileSync(new URL("../data/nws-alerts-2026-12-15_22.json.gz", import.meta.url))).toString("utf8"));
// id suffix -> the time zone of the forecast office's area
const PICK = [
  ["b2b993b08a022131594da77edeaacbf433a0281d.001.1", "America/Chicago"], // Tornado Warning, Norman OK
  ["bc26886d9baeb23f558045d6db1f31b06d43f649.001.1", "America/Chicago"], // destructive Severe Thunderstorm Warning, Lubbock TX
  ["0212194894f48c1bbf28e23ab4d4af7cf2cb9aa4.001.1", "America/New_York"], // Flash Flood Warning, Miami FL
  ["ac383dd23e008fc6c9cf4a34c54d24f1d64b997e.001.1", "America/Denver"], // Snow Squall Warning, Grand Junction CO
  ["9fc9e8fb411e5ec8f9f6f8b1f41a1b919583d348.001.1", "America/Chicago"], // Dust Storm Warning, Lubbock TX
  ["0b470c38181d7de8b17ca23aac3735487a5e8c47.001.2", "America/New_York"], // Winter Storm Warning, Burlington VT (no template)
  ["7821053cf769131def5f1c988df445ec46f084f3.001.1", "America/Denver"], // Extreme Cold Warning, Albuquerque NM (no template)
];
const KEEP = ["id", "areaDesc", "sent", "effective", "onset", "expires", "ends", "status", "messageType", "category", "severity", "certainty",
  "urgency", "event", "senderName", "headline", "description", "instruction", "response", "parameters"];
const samples = PICK.map(([suffix, timeZone]) => {
  const p = snap.alerts.find((a) => a.id.endsWith(suffix));
  if (!p) throw new Error(`missing ${suffix}`);
  return { timeZone, alert: Object.fromEntries(KEEP.filter((k) => k in p).map((k) => [k, p[k]])) };
});
writeFileSync(new URL("../data/samples.json", import.meta.url), JSON.stringify(samples, null, 1));
console.log(samples.map((s) => `${s.alert.event} | ${s.alert.senderName}`).join("\n"));
