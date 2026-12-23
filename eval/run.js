// Measure C: run Heedline on the live-alert snapshot. The test split is held out: --final, once.
//   node eval/run.js --split dev
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { chooseTemplate, endTime, fill, sections } from "../src/heedline.js";
import { untilInstant, weaTemplate, textLevel } from "./truth.js";

const a = process.argv.slice(2);
const split = a.includes("--split") ? a[a.indexOf("--split") + 1] : "dev";
if (split === "test" && !a.includes("--final")) { console.error("test is held out: run it once, with --final, after the explainer is frozen"); process.exit(1); }
const snap = JSON.parse(gunzipSync(readFileSync(new URL("../data/nws-alerts-2026-12-15_22.json.gz", import.meta.url))).toString("utf8"));
const templates = JSON.parse(readFileSync(new URL("../data/templates.json", import.meta.url), "utf8"));
const CUT = Date.parse("2026-12-19T00:00:00Z");
const alerts = snap.alerts.filter((p) => (split === "dev" ? Date.parse(p.sent) < CUT : Date.parse(p.sent) >= CUT))
  .filter((p) => p.messageType === "Alert" || p.messageType === "Update");

const r = { split, alerts: alerts.length, time: { with_truth: 0, heedline: 0, expires_baseline: 0, misses: [] },
  wea: { n: 0, right: 0, misses: [] }, level: { n: 0, right: 0, misses: [] }, fills: { alerts: 0, renders: 0, complete: 0, problems: [] },
  sections: { structured: 0, complete: 0, misses: [] }, by_template: {} };

for (const p of alerts) {
  // C1 time
  const truthText = p.parameters?.CMAMlongtext?.[0] || (p.parameters?.NWSheadline || []).join(" ");
  const truth = untilInstant(truthText, p.sent);
  const end = endTime(p);
  if (truth !== null) {
    r.time.with_truth++;
    if (end && Math.abs(Date.parse(end) - truth) < 60_000) r.time.heedline++;
    else if (r.time.misses.length < 40) r.time.misses.push({ id: p.id, event: p.event, text: truthText.slice(0, 160), truth: new Date(truth).toISOString(), heedline: end, ends: p.ends, expires: p.expires });
    if (p.expires && Math.abs(Date.parse(p.expires) - truth) < 60_000) r.time.expires_baseline++;
  }
  // C2 template choice
  const chosen = chooseTemplate(p);
  if (chosen) r.by_template[chosen] = (r.by_template[chosen] || 0) + 1;
  const wea = weaTemplate(p.parameters?.CMAMtext?.[0]);
  if (p.parameters?.CMAMtext) {
    r.wea.n++;
    if (chosen === wea) r.wea.right++; else r.wea.misses.push({ id: p.id, event: p.event, cmam: p.parameters.CMAMtext[0], chosen });
  }
  const lvl = textLevel(p);
  if (lvl !== undefined) {
    r.level.n++;
    if ((chosen || null) === lvl) r.level.right++; else if (r.level.misses.length < 40) r.level.misses.push({ id: p.id, event: p.event, expected: lvl, chosen });
  }
  // C3 fills
  if (chosen) {
    r.fills.alerts++;
    for (const lang of Object.keys(templates.languages)) {
      r.fills.renders++;
      const f = fill(p, lang, { templates });
      const ok = f && !/\[[A-Z ]+\]/.test(f.text) && f.text.includes(f.location) && f.text.includes(f.time);
      if (ok) r.fills.complete++; else if (r.fills.problems.length < 40) r.fills.problems.push({ id: p.id, lang, text: f?.text?.slice(0, 200) });
    }
  }
  // C4 sections
  const d = String(p.description || "");
  const present = [...new Set([...d.matchAll(/(?:^|\n)\s*(?:\* )?(WHAT|WHERE|WHEN|IMPACTS|HAZARD|SOURCE|IMPACT)\.\.\./g)].map((m) => m[1]))];
  if (present.length) {
    r.sections.structured++;
    const got = sections(p);
    const ok = present.every((k) => got?.[k] && got[k].trim().length > 0);
    if (ok) r.sections.complete++; else if (r.sections.misses.length < 30) r.sections.misses.push({ id: p.id, present, got: Object.keys(got || {}) });
  }
}
const pct = (x, n) => (n ? +(100 * x / n).toFixed(1) : null);
r.summary = {
  time: `${r.time.heedline}/${r.time.with_truth} (${pct(r.time.heedline, r.time.with_truth)}%); expires baseline ${r.time.expires_baseline}/${r.time.with_truth} (${pct(r.time.expires_baseline, r.time.with_truth)}%); no parseable time: ${alerts.length - r.time.with_truth}`,
  wea: `${r.wea.right}/${r.wea.n}`, level: `${r.level.right}/${r.level.n}`,
  fills: `${r.fills.complete}/${r.fills.renders} renders across ${r.fills.alerts} alerts`,
  sections: `${r.sections.complete}/${r.sections.structured}`,
};
mkdirSync(new URL("./reports/", import.meta.url), { recursive: true });
writeFileSync(new URL(`./reports/${split}.json`, import.meta.url), JSON.stringify(r, null, 1));
console.log(JSON.stringify({ split, alerts: alerts.length, ...r.summary, by_template: r.by_template }, null, 1));
