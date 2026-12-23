// Ground truth read from each alert's own wording, independent of Heedline's code.
const ZONES = { EST: -5, EDT: -4, CST: -6, CDT: -5, MST: -7, MDT: -6, PST: -8, PDT: -7, AKST: -9, AKDT: -8, HST: -10, HDT: -9,
  SST: -11, CHST: 10, AST: -4, ADT: -3, UTC: 0, GMT: 0 };
const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const RE = /(?:UNTIL|TO|THROUGH|EXPIRES? AT)\s+(NOON|MIDNIGHT|(\d{1,2})(?::?(\d{2}))?\s*(AM|PM))\s+(EST|EDT|CST|CDT|MST|MDT|PST|PDT|AKST|AKDT|HST|HDT|SST|CHST|AST|ADT|UTC|GMT)(?:\s+(SUNDAY|MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY))?/g;

/** The instant named by the last "until <time> <zone> [day]" in the text, as epoch ms, or null. */
export function untilInstant(text, sentIso) {
  const t = String(text || "").toUpperCase().replace(/\s+/g, " ");
  const all = [...t.matchAll(RE)];
  if (!all.length) return null;
  const m = all.at(-1);
  let h, min;
  if (m[1] === "NOON") { h = 12; min = 0; } else if (m[1] === "MIDNIGHT") { h = 0; min = 0; } else {
    let raw = m[2], mm = m[3];
    if (!mm && raw.length > 2) { mm = raw.slice(-2); raw = raw.slice(0, -2); } // "745 PM"
    h = Number(raw) % 12 + (m[4] === "PM" ? 12 : 0); min = Number(mm || 0);
  }
  const off = ZONES[m[5]];
  const sent = Date.parse(sentIso);
  // Walk forward day by day in the named zone until the local time is at or after "sent" (and on the named day).
  const localSent = new Date(sent + off * 3600_000);
  for (let d = 0; d < 9; d++) {
    const cand = Date.UTC(localSent.getUTCFullYear(), localSent.getUTCMonth(), localSent.getUTCDate() + d, h, min) - off * 3600_000;
    if (cand < sent - 60_000) continue;
    if (m[6] && DAYS[new Date(cand + off * 3600_000).getUTCDay()] !== m[6]) continue;
    return cand;
  }
  return null;
}

/** The template a WEA text names ("NWS: TORNADO WARNING in this area ..."), or null. */
export function weaTemplate(cmam) {
  const t = String(cmam || "").toUpperCase();
  for (const [re, name] of [[/TORNADO EMERGENCY/, "Tornado Emergency"], [/TORNADO WARNING/, "Tornado Warning"],
    [/FLASH FLOOD EMERGENCY/, "Flash Flood Emergency"], [/FLASH FLOOD WARNING/, "Flash Flood Warning"],
    [/SEVERE THUNDERSTORM WARNING|SEVERE TSTORM WARNING|SVR TSTM/, "Severe Thunderstorm Warning"], [/SNOW SQUALL/, "Snow Squall Warning"],
    [/DUST STORM/, "Dust Storm Warning"], [/HURRICANE WARNING/, "Hurricane Warning"], [/STORM SURGE/, "Storm Surge Warning"],
    [/EXTREME WIND/, "Extreme Wind Warning"], [/TSUNAMI/, "Tsunami Warning"]]) if (re.test(t)) return name;
  return null;
}

/** Emergency / destructive level stated in the alert's text, for the three tagged warning types. */
export function textLevel(alert) {
  const t = `${(alert.parameters?.NWSheadline || []).join(" ")} ${alert.description || ""}`.toUpperCase().replace(/\s+/g, " ");
  if (alert.event === "Tornado Warning") return /TORNADO EMERGENCY/.test(t) ? "Tornado Emergency" : "Tornado Warning";
  if (alert.event === "Flash Flood Warning") return /FLASH FLOOD EMERGENCY/.test(t) ? "Flash Flood Emergency" : "Flash Flood Warning";
  if (alert.event === "Severe Thunderstorm Warning") return /DAMAGE THREAT\.{3}DESTRUCTIVE/.test(t) ? "Severe Thunderstorm Warning" : null;
  return undefined;
}
