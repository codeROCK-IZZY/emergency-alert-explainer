// Command line: the alerts in effect at a ZIP code, address or point, in one language.
//   node src/cli.js --zip 73301 --lang es
//   node src/cli.js --address "100 N Main St, Lubbock, TX" --lang vi
//   node src/cli.js --sample 0 --lang ko
import { readFileSync } from "node:fs";
import { lookup } from "./http.js";
import { explain } from "./explain.js";

const a = process.argv.slice(2);
const arg = (k) => (a.includes(`--${k}`) ? a[a.indexOf(`--${k}`) + 1] : null);
const lang = arg("lang") || "en";

function show(x) {
  console.log(`\n${x.event.toUpperCase()}  (${x.sender}; ${x.status === "ended" ? "ended" : "until"} ${x.ends})`);
  console.log(x.area);
  if (x.official) {
    const o = x.official.find((t) => t.lang === lang) || x.official[0];
    console.log(`\nOfficial ${o.name} text (FCC template "${x.template}"):\n${o.text}`);
    for (const n of o.notes) console.log(`\nNOTE: ${n}`);
  } else {
    console.log(`\nThe FCC has no official translation for a ${x.event}. Heedline does not machine-translate safety instructions.`);
  }
  for (const s of x.sections) console.log(`\n${s.label}: ${s.text}`);
  for (const f of x.facts) console.log(`${f.label}: ${f.text}`);
}

if (arg("sample") !== null) {
  const s = JSON.parse(readFileSync(new URL("../data/samples.json", import.meta.url), "utf8"))[Number(arg("sample"))];
  show(explain(s.alert, { timeZone: s.timeZone, now: null }));
} else {
  const q = new URLSearchParams();
  for (const k of ["zip", "address", "lat", "lon"]) if (arg(k)) q.set(k, arg(k));
  try {
    const r = await lookup(q);
    console.log(`${r.place} (${r.timeZone}): ${r.alerts.length} alert${r.alerts.length === 1 ? "" : "s"} in effect`);
    r.alerts.forEach(show);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
