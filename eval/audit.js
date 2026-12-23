// Measure A: automatic checks of all 270 official template texts against the English ones.
// Flags are then judged by hand in eval/audit.md.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const T = JSON.parse(readFileSync(new URL("../data/templates.json", import.meta.url), "utf8"));
const en = T.languages.en.templates;
const FIELDS = ["[SENDING AGENCY]", "[LOCATION]", "[TIME]", "[URL]"];
const count = (s, f) => s.split(f).length - 1;
const nums = (s) => (s.match(/\d+/g) || []);

// difflib.SequenceMatcher-style ratio on characters (Ratcliff/Obershelp).
function ratio(a, b) {
  const match = (a, b) => {
    if (!a.length || !b.length) return 0;
    let best = 0, ai = 0, bi = 0;
    const prev = new Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) {
      let diag = 0;
      for (let j = 1; j <= b.length; j++) {
        const tmp = prev[j];
        prev[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
        if (prev[j] > best) { best = prev[j]; ai = i - best; bi = j - best; }
        diag = tmp;
      }
    }
    if (!best) return 0;
    return best + match(a.slice(0, ai), b.slice(0, bi)) + match(a.slice(ai + best), b.slice(bi + best));
  };
  return (2 * match(a, b)) / (a.length + b.length);
}

const flags = [];
const PAIRS = [["Tornado Warning", "Tornado Emergency"], ["Flash Flood Warning", "Flash Flood Emergency"]];
const enSim = Object.fromEntries(PAIRS.map(([w, e]) => [w, ratio(en[w], en[e])]));
for (const [code, set] of Object.entries(T.languages)) {
  if (code === "en") continue;
  for (const name of T.templates) {
    const s = set.templates[name], e = en[name];
    for (const f of FIELDS) if (count(s, f) !== count(e, f)) flags.push({ lang: code, template: name, check: "fields", detail: `${f}: ${count(s, f)} vs ${count(e, f)} in English` });
    const missing = nums(e).filter((n) => !nums(s).includes(n));
    if (missing.length) flags.push({ lang: code, template: name, check: "numbers", detail: `missing ${missing.join(", ")}` });
  }
  for (const [w, em] of PAIRS) {
    const W = set.templates[w], E = set.templates[em];
    const sim = ratio(W, E), len = W.length / E.length;
    if (sim > enSim[w] + 0.10 || len >= 0.95) flags.push({ lang: code, template: w, check: "warning-vs-emergency",
      detail: `similarity to ${em} ${sim.toFixed(2)} (English ${enSim[w].toFixed(2)}); length ${(100 * len).toFixed(0)}% of the emergency text` });
  }
}
mkdirSync(new URL("./reports/", import.meta.url), { recursive: true });
writeFileSync(new URL("./reports/audit-flags.json", import.meta.url), JSON.stringify({ english_similarity: enSim, flags }, null, 1));
const by = {}; for (const f of flags) by[f.check] = (by[f.check] || 0) + 1;
console.log(flags.length, "flags", by);
for (const f of flags) console.log(`${f.lang}\t${f.template}\t${f.check}\t${f.detail}`);
