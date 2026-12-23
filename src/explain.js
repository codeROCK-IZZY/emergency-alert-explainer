// Turn one NWS alert into what the page shows: the official template in every language (or a plain statement that
// none exists), the alert's own sections in plain labels, and facts from its tags.
import { TEMPLATES, chooseTemplate, endTime, fill, sections, facts, formatTime } from "./heedline.js";

// Each language's own name, and its writing direction.
export const LANGS = {
  en: ["English", "ltr"], es: ["Español", "ltr"], "zh-Hans": ["简体中文", "ltr"], "zh-Hant": ["繁體中文", "ltr"], tl: ["Tagalog", "ltr"],
  vi: ["Tiếng Việt", "ltr"], ar: ["العربية", "rtl"], fr: ["Français", "ltr"], ko: ["한국어", "ltr"], ru: ["Русский", "ltr"],
  ht: ["Kreyòl ayisyen", "ltr"], de: ["Deutsch", "ltr"], hi: ["हिन्दी", "ltr"], pt: ["Português", "ltr"], it: ["Italiano", "ltr"],
};

// The colors NWS gives each alert type on its hazards map (weather.gov/help-map). Unlisted types get gray.
const COLORS = {
  "Tornado Warning": "#FF0000", "Tornado Watch": "#FFFF00", "Severe Thunderstorm Warning": "#FFA500", "Severe Thunderstorm Watch": "#DB7093",
  "Flash Flood Warning": "#8B0000", "Flash Flood Watch": "#2E8B57", "Flood Warning": "#00FF00", "Flood Watch": "#2E8B57", "Flood Advisory": "#00FF7F",
  "Snow Squall Warning": "#C71585", "Dust Storm Warning": "#FFE4C4", "Blowing Dust Advisory": "#BDB76B", "Hurricane Warning": "#DC143C",
  "Tropical Storm Warning": "#B22222", "Storm Surge Warning": "#B524F7", "Extreme Wind Warning": "#FF8C00", "Tsunami Warning": "#FD6347",
  "Winter Storm Warning": "#FF69B4", "Winter Storm Watch": "#4682B4", "Blizzard Warning": "#FF4500", "Ice Storm Warning": "#8B008B",
  "Winter Weather Advisory": "#7B68EE", "Lake Effect Snow Warning": "#008B8B", "Extreme Cold Warning": "#0000FF", "Extreme Cold Watch": "#5F9EA0",
  "Cold Weather Advisory": "#AFEEEE", "Freeze Warning": "#483D8B", "Freeze Watch": "#00FFFF", "Frost Advisory": "#6495ED",
  "High Wind Warning": "#DAA520", "High Wind Watch": "#B8860B", "Wind Advisory": "#D2B48C", "Lake Wind Advisory": "#D2B48C",
  "Gale Warning": "#DDA0DD", "Gale Watch": "#FFC0CB", "Storm Warning": "#9400D3", "Hazardous Seas Warning": "#D8BFD8", "Small Craft Advisory": "#D8BFD8",
  "High Surf Warning": "#228B22", "High Surf Advisory": "#BA55D3", "Rip Current Statement": "#40E0D0", "Beach Hazards Statement": "#40E0D0",
  "Coastal Flood Warning": "#228B22", "Coastal Flood Watch": "#66CDAA", "Coastal Flood Advisory": "#7CFC00", "Red Flag Warning": "#FF1493",
  "Fire Weather Watch": "#FFDEAD", "Dense Fog Advisory": "#708090", "Special Weather Statement": "#FFE4B5", "Air Quality Alert": "#808080",
  "Heat Advisory": "#FF7F50", "Extreme Heat Warning": "#C71585", "Avalanche Warning": "#1E90FF",
};

// Plain labels for the NWS section headings.
const LABELS = { WHAT: "What", HAZARD: "What", WEATHER: "Weather", WHERE: "Where", WHEN: "When", SOURCE: "How they know",
  IMPACTS: "What it could do", IMPACT: "What it could do", "ADDITIONAL DETAILS": "More", ACTIONS: "What to do" };
const ORDER = ["ACTIONS", "WHAT", "HAZARD", "WEATHER", "WHERE", "WHEN", "IMPACTS", "IMPACT", "SOURCE", "ADDITIONAL DETAILS"];

/** The template names, for saying which alert types have an official translation. */
export const TEMPLATE_NAMES = TEMPLATES.templates;

/**
 * p: NWS CAP properties. timeZone: the reader's IANA zone. now: epoch ms, or null for a past sample (no "from now").
 */
export function explain(p, { timeZone, now = Date.now() } = {}) {
  const name = chooseTemplate(p);
  const official = name
    ? Object.keys(LANGS).map((lang) => {
      const f = fill(p, lang, { timeZone });
      return { lang, name: LANGS[lang][0], dir: LANGS[lang][1], text: f.text, notes: f.notes };
    })
    : null;
  const secs = sections(p);
  const end = endTime(p);
  const at = now ?? Date.parse(p.sent);
  const status = p.messageType === "Cancel" ? "cancelled"
    : end && Date.parse(end) < at ? "ended"
      : p.onset && Date.parse(p.onset) > at + 5 * 60_000 ? "later" : "now";
  return {
    id: p.id,
    event: p.event,
    color: COLORS[p.event] || "#9AA5AE",
    headline: (p.parameters?.NWSheadline || [])[0] || "",
    sender: p.senderName || "National Weather Service",
    area: p.areaDesc || "",
    sent: formatTime(p.sent, "en", timeZone),
    starts: p.onset ? formatTime(p.onset, "en", timeZone) : "",
    ends: end ? formatTime(end, "en", timeZone) : "",
    status,
    template: name,
    official,
    // What a phone received in English, when NWS sent this one as a Wireless Emergency Alert.
    wea: (p.parameters?.CMAMlongtext || p.parameters?.CMAMtext || [])[0] || null,
    sections: ORDER.filter((k) => secs[k]).map((k) => ({ label: LABELS[k], text: secs[k] })),
    facts: facts(p, timeZone, now),
    severity: p.severity || "",
  };
}

// Most serious first, so a tornado warning is never below a frost advisory.
const RANK = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3, Unknown: 4 };
export function sortAlerts(list) {
  return [...list].sort((a, b) => (a.template ? 0 : 1) - (b.template ? 0 : 1) || (RANK[a.severity] ?? 5) - (RANK[b.severity] ?? 5));
}
