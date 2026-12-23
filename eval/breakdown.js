// Breakdown of a finished run, written after the held-out run. It changes no score in eval/reports/{split}.json:
// it only splits the same results to show where the misses come from.
//   node eval/breakdown.js --split test
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { chooseTemplate, endTime } from "../src/heedline.js";
import { untilInstant } from "./truth.js";

const a = process.argv.slice(2);
const split = a.includes("--split") ? a[a.indexOf("--split") + 1] : "dev";
const snap = JSON.parse(gunzipSync(readFileSync(new URL("../data/nws-alerts-2026-12-15_22.json.gz", import.meta.url))).toString("utf8"));
const report = JSON.parse(readFileSync(new URL(`./reports/${split}.json`, import.meta.url), "utf8"));
const CUT = Date.parse("2026-12-19T00:00:00Z");
const alerts = snap.alerts.filter((p) => (split === "dev" ? Date.parse(p.sent) < CUT : Date.parse(p.sent) >= CUT))
  .filter((p) => p.messageType === "Alert" || p.messageType === "Update");
const byId = new Map(alerts.map((p) => [p.id, p]));

const out = { split, time: { misses: 0, multi_hazard_headline: 0, single: 0, by_event: {} }, template_alerts_time: { n: 0, heedline: 0, expires: 0 },
  level_and_wea_misses: [] };
for (const p of alerts) {
  const text = p.parameters?.CMAMlongtext?.[0] || (p.parameters?.NWSheadline || []).join(" ");
  const truth = untilInstant(text, p.sent);
  if (truth === null) continue;
  const end = endTime(p);
  const right = end && Math.abs(Date.parse(end) - truth) < 60_000;
  if (chooseTemplate(p)) {
    out.template_alerts_time.n++;
    if (right) out.template_alerts_time.heedline++;
    if (p.expires && Math.abs(Date.parse(p.expires) - truth) < 60_000) out.template_alerts_time.expires++;
  }
  if (right) continue;
  out.time.misses++;
  // A headline that names more than one hazard period ("...GALE WARNING REMAINS IN EFFECT UNTIL 6 AM... SMALL CRAFT
  // ADVISORY IN EFFECT FROM...") gives the truth rule several times to choose from; it takes the last.
  const multi = (text.toUpperCase().match(/IN EFFECT|WILL EXPIRE|HAS EXPIRED|IS CANCELLED/g) || []).length > 1;
  out.time[multi ? "multi_hazard_headline" : "single"]++;
  out.time.by_event[p.event] = (out.time.by_event[p.event] || 0) + 1;
}
// Each template or level miss, with the NWS tag and WEA text beside it, for reading by hand.
const seen = new Set();
for (const m of [...report.level.misses, ...report.wea.misses]) {
  if (seen.has(m.id)) continue;
  seen.add(m.id);
  const p = byId.get(m.id);
  out.level_and_wea_misses.push({ id: m.id, event: p.event, chosen: m.chosen, thunderstormDamageThreat: p.parameters?.thunderstormDamageThreat?.[0] || null,
    wea_text: p.parameters?.CMAMtext?.[0] || null, description_mentions: (String(p.description).toUpperCase().match(/DESTRUCTIVE[^.]{0,40}/) || [null])[0] });
}
writeFileSync(new URL(`./reports/${split}-breakdown.json`, import.meta.url), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, level_and_wea_misses: out.level_and_wea_misses.length }, null, 1));
