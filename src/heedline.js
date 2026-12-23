// Heedline core: pick the FCC's official multilingual template for an NWS alert, fill it in, and pull the
// alert's own text apart into plain sections. Works on NWS API CAP properties (api.weather.gov/alerts).
import { readFileSync } from "node:fs";

export const TEMPLATES = JSON.parse(readFileSync(new URL("../data/templates.json", import.meta.url), "utf8"));
export const AUDIT = JSON.parse(readFileSync(new URL("../data/audit.json", import.meta.url), "utf8"));

// BCP 47 tags for formatting times in each template language. Haitian Creole has no locale data in ICU,
// so its times are written the French way, which Haitian readers also use.
export const LOCALES = { en: "en-US", ar: "ar", "zh-Hans": "zh-Hans-CN", "zh-Hant": "zh-Hant-TW", fr: "fr", de: "de", ht: "fr-HT",
  hi: "hi-IN", it: "it", ko: "ko", pt: "pt-BR", ru: "ru", es: "es-US", tl: "fil", vi: "vi" };

const SAME = new Set(["Snow Squall Warning", "Dust Storm Warning", "Hurricane Warning", "Storm Surge Warning", "Extreme Wind Warning", "Tsunami Warning"]);
const param = (p, k) => (p.parameters?.[k] || [])[0] || "";
const textOf = (p) => `${(p.parameters?.NWSheadline || []).join(" ")} ${p.description || ""}`.toUpperCase().replace(/\s+/g, " ");

/** The FCC template that matches this alert, or null when there is none. */
export function chooseTemplate(p) {
  const e = p.event;
  if (e === "Tornado Warning") {
    return /CATASTROPHIC/i.test(param(p, "tornadoDamageThreat")) || /TORNADO EMERGENCY/.test(textOf(p)) ? "Tornado Emergency" : "Tornado Warning";
  }
  if (e === "Flash Flood Warning") {
    return /CATASTROPHIC/i.test(param(p, "flashFloodDamageThreat")) || /FLASH FLOOD EMERGENCY/.test(textOf(p)) ? "Flash Flood Emergency" : "Flash Flood Warning";
  }
  if (e === "Severe Thunderstorm Warning") {
    // The official template says "DESTRUCTIVE 80 mile per hour winds", so it fits only destructive warnings.
    return /DESTRUCTIVE/i.test(param(p, "thunderstormDamageThreat")) || /DAMAGE THREAT\.{3}DESTRUCTIVE/.test(textOf(p)) ? "Severe Thunderstorm Warning" : null;
  }
  return SAME.has(e) ? e : null;
}

/**
 * When the hazard ends. CAP's `expires` is when this message stops being current (often hours before a
 * winter storm ends), so `ends` comes first, then NWS's eventEndingTime, then `expires`.
 */
export function endTime(p) {
  return p.ends || param(p, "eventEndingTime") || p.expires || null;
}

/** A UTC offset like "-06:00" from an ISO time, for formatting when no time zone name is known. */
function offsetZone(iso) {
  const m = String(iso || "").match(/([+-])(\d{2}):(\d{2})$/);
  if (!m || m[3] !== "00") return "UTC";
  const h = Number(m[2]);
  return h === 0 ? "UTC" : `Etc/GMT${m[1] === "-" ? "+" : "-"}${h}`; // Etc/GMT signs are inverted
}

/** "8:00 PM CST, Tue" style text in the reader's language and time zone. */
export function formatTime(iso, lang = "en", timeZone) {
  if (!iso) return "";
  const tz = timeZone || offsetZone(iso);
  const opts = { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: tz, timeZoneName: "short" };
  let out;
  try { out = new Intl.DateTimeFormat(LOCALES[lang] || lang, opts).format(new Date(iso)); }
  catch { out = new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(iso)); }
  // Some locales (zh-Hant) bracket an untranslated zone name, "[CST]", which reads like an unfilled field.
  return out.replace(/\[([A-Z]{2,5})\]/g, "$1");
}

/** The official template text for this alert in one language, with every field filled in. */
export function fill(p, lang, { templates = TEMPLATES, timeZone, url = "https://www.weather.gov" } = {}) {
  const name = chooseTemplate(p);
  const set = templates.languages[lang];
  if (!name || !set) return null;
  const location = String(p.areaDesc || "").trim() || "your area";
  const time = formatTime(endTime(p), lang, timeZone);
  const agency = p.senderName || "National Weather Service";
  const text = set.templates[name]
    .replaceAll("[SENDING AGENCY]", agency).replaceAll("[LOCATION]", location).replaceAll("[TIME]", time).replaceAll("[URL]", url);
  const notes = (AUDIT.findings || []).filter((f) => f.lang === lang && f.template === name && f.verdict === "error").map((f) => f.note);
  return { template: name, lang, language: set.language, text, location, time, agency, notes };
}

const SECTION = /(?:^|\n)\s*(?:\* )?(WHAT|WHERE|WHEN|IMPACTS|ADDITIONAL DETAILS|HAZARD|SOURCE|IMPACT|WEATHER)\.\.\./g;

/** The alert's own bulleted sections (WHAT, WHERE, WHEN, IMPACTS / HAZARD, SOURCE, IMPACT) as plain text. */
export function sections(p) {
  const d = String(p.description || "").replace(/\r/g, "");
  const marks = [...d.matchAll(SECTION)];
  const out = {};
  marks.forEach((m, i) => {
    const start = m.index + m[0].length;
    const end = i + 1 < marks.length ? marks[i + 1].index : d.length;
    let body = d.slice(start, end);
    // "IMPACTS...\n\n* one\n\n* two" lists its points as bullets under the heading; otherwise a section
    // ends at a blank line or the next bullet.
    if (/^\s*\n\s*\* /.test(body)) body = body.split(/\n\s*\* /).slice(1).map((b) => b.replace(/\s+/g, " ").trim()).join(" ");
    else body = body.split(/\n\s*\n|\n\s*\* /)[0];
    body = body.replace(/\s+/g, " ").trim();
    if (body) out[m[1]] = body;
  });
  if (p.instruction) out.ACTIONS = String(p.instruction).replace(/\s+/g, " ").trim();
  return out;
}

const DETECTION = {
  "RADAR INDICATED": "Seen on radar. Nobody has confirmed it on the ground yet.",
  OBSERVED: "Confirmed: spotted by people or on radar as it happens.",
  "RADAR CONFIRMED": "Confirmed on radar.",
  POSSIBLE: "Possible.",
};
const HAIL = [[4, "softball"], [2.75, "baseball"], [2.5, "tennis ball"], [1.75, "golf ball"], [1.5, "ping pong ball"], [1.25, "half dollar"], [1, "quarter"], [0.88, "nickel"], [0.75, "penny"]];

/** Plain-English facts drawn from the alert's structured fields. */
export function facts(p, timeZone, now = Date.now()) {
  const out = [];
  const end = endTime(p);
  if (end) {
    // now = null leaves out "N minutes from now" (used for past sample alerts).
    const mins = now === null ? 0 : Math.round((Date.parse(end) - now) / 60000);
    out.push({ label: "Until", text: formatTime(end, "en", timeZone) + (mins > 0 && mins < 48 * 60 ? ` (${mins < 120 ? `${mins} minutes` : `about ${Math.round(mins / 60)} hours`} from now)` : "") });
  }
  const det = param(p, "tornadoDetection") || param(p, "snowSquallDetection") || param(p, "flashFloodDetection") || param(p, "waterspoutDetection");
  if (det) out.push({ label: "How it was detected", text: DETECTION[det.toUpperCase()] || det });
  const gust = param(p, "maxWindGust");
  if (gust) out.push({ label: "Strongest wind gusts", text: gust.toLowerCase() });
  const hail = parseFloat(String(param(p, "maxHailSize")).replace(/[^0-9.]/g, ""));
  if (hail > 0) { const h = HAIL.find(([s]) => hail >= s); out.push({ label: "Largest hail", text: `${hail} inch${hail === 1 ? "" : "es"}${h ? ` (${h[1]} size)` : ""}` }); }
  const lvl = { Extreme: "Extraordinary threat to life or property", Severe: "Significant threat to life or property", Moderate: "Possible threat to life or property", Minor: "Minimal threat" }[p.severity];
  if (lvl) out.push({ label: "Severity (NWS)", text: lvl });
  const urg = { Immediate: "Act now", Expected: "Act soon, within the next hour", Future: "Prepare: it's expected later" }[p.urgency];
  if (urg) out.push({ label: "Urgency (NWS)", text: urg });
  return out;
}
