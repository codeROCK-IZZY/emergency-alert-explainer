// Measure B: how many 2025 NWS alerts have an official multilingual template (IEM VTEC archive).
//   node eval/coverage.js data/raw/warnings-2025.csv
import { createReadStream, writeFileSync, mkdirSync } from "node:fs";
import { createInterface } from "node:readline";

const SIMPLE = { SQ: "Snow Squall Warning", DS: "Dust Storm Warning", HU: "Hurricane Warning", SS: "Storm Surge Warning", EW: "Extreme Wind Warning", TS: "Tsunami Warning" };
function template(r) {
  if (r.significance !== "W") return null;
  if (r.phenomena === "TO") return r.is_emergency === "True" ? "Tornado Emergency" : "Tornado Warning";
  if (r.phenomena === "FF") return r.is_emergency === "True" ? "Flash Flood Emergency" : "Flash Flood Warning";
  if (r.phenomena === "SV") return r.damagetag === "DESTRUCTIVE" ? "Severe Thunderstorm Warning" : null;
  return SIMPLE[r.phenomena] || null;
}
const rl = createInterface({ input: createReadStream(process.argv[2]) });
let head = null; const events = new Map();
for await (const line of rl) {
  const c = line.split(",");
  if (!head) { head = c; continue; }
  const r = Object.fromEntries(head.map((h, i) => [h, c[i]]));
  // One record per event, whatever its final status (IEM's status column holds each segment's last state,
  // mostly CAN or EXP). An event counts as an emergency or destructive if any of its rows is tagged so.
  const k = `${r.wfo}.${r.phenomena}.${r.significance}.${r.eventid}.${r.vtec_year}`;
  const prev = events.get(k);
  if (!prev) { events.set(k, { ...r }); continue; }
  if (r.is_emergency === "True") prev.is_emergency = "True";
  if (r.damagetag === "DESTRUCTIVE") prev.damagetag = "DESTRUCTIVE";
}
const out = { events: events.size, by_significance: {}, by_template: {}, warnings: { total: 0, with_template: 0 }, all: { total: 0, with_template: 0 }, top_without: {} };
const NAMES = { W: "warning", A: "watch", Y: "advisory", S: "statement" };
for (const r of events.values()) {
  const t = template(r);
  out.by_significance[NAMES[r.significance] || r.significance] = (out.by_significance[NAMES[r.significance] || r.significance] || 0) + 1;
  out.all.total++; if (t) out.all.with_template++;
  if (r.significance === "W") { out.warnings.total++; if (t) out.warnings.with_template++; }
  if (t) out.by_template[t] = (out.by_template[t] || 0) + 1;
  else { const k = `${r.phenomena}.${r.significance}`; out.top_without[k] = (out.top_without[k] || 0) + 1; }
}
out.top_without = Object.fromEntries(Object.entries(out.top_without).sort((a, b) => b[1] - a[1]).slice(0, 15));
mkdirSync(new URL("./reports/", import.meta.url), { recursive: true });
writeFileSync(new URL("./reports/coverage-2025.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
