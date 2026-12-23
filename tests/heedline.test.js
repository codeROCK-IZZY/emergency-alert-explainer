import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseTemplate, endTime, fill, sections, facts, formatTime, TEMPLATES, AUDIT } from "../src/heedline.js";
import { untilInstant, weaTemplate } from "../eval/truth.js";

const alert = (over = {}) => ({
  event: "Tornado Warning", areaDesc: "Lubbock, TX", senderName: "NWS Lubbock TX",
  sent: "2026-12-16T20:00:00-06:00", expires: "2026-12-16T20:45:00-06:00", ends: null,
  parameters: {}, description: "", ...over,
});

test("tornado warnings pick the warning template unless the text or tag says emergency", () => {
  assert.equal(chooseTemplate(alert()), "Tornado Warning");
  assert.equal(chooseTemplate(alert({ parameters: { tornadoDamageThreat: ["CATASTROPHIC"] } })), "Tornado Emergency");
  assert.equal(chooseTemplate(alert({ description: "...TORNADO EMERGENCY FOR WESTERN LUBBOCK..." })), "Tornado Emergency");
});

test("flash flood emergency follows the damage tag", () => {
  assert.equal(chooseTemplate(alert({ event: "Flash Flood Warning" })), "Flash Flood Warning");
  assert.equal(chooseTemplate(alert({ event: "Flash Flood Warning", parameters: { flashFloodDamageThreat: ["CATASTROPHIC"] } })), "Flash Flood Emergency");
});

test("the severe thunderstorm template is used only for destructive storms", () => {
  assert.equal(chooseTemplate(alert({ event: "Severe Thunderstorm Warning" })), null);
  assert.equal(chooseTemplate(alert({ event: "Severe Thunderstorm Warning", parameters: { thunderstormDamageThreat: ["DESTRUCTIVE"] } })), "Severe Thunderstorm Warning");
});

test("events with no official template get none", () => {
  for (const e of ["Winter Storm Warning", "Gale Warning", "Flood Advisory", "Tornado Watch"]) assert.equal(chooseTemplate(alert({ event: e })), null);
  assert.equal(chooseTemplate(alert({ event: "Snow Squall Warning" })), "Snow Squall Warning");
});

test("end time prefers ends, then eventEndingTime, then expires", () => {
  assert.equal(endTime(alert()), "2026-12-16T20:45:00-06:00");
  assert.equal(endTime(alert({ parameters: { eventEndingTime: ["2026-12-17T06:00:00-06:00"] } })), "2026-12-17T06:00:00-06:00");
  assert.equal(endTime(alert({ ends: "2026-12-18T00:00:00-06:00", parameters: { eventEndingTime: ["x"] } })), "2026-12-18T00:00:00-06:00");
});

test("times are written in the reader's language and zone", () => {
  assert.match(formatTime("2026-12-16T20:45:00-06:00", "en", "America/Chicago"), /8:45\s?PM CST/);
  assert.match(formatTime("2026-12-16T20:45:00-06:00", "es", "America/Chicago"), /8:45/);
  // With no zone name, the offset in the ISO time is used.
  assert.match(formatTime("2026-12-16T20:45:00-06:00", "en"), /8:45\s?PM/);
});

test("every NWS template fills completely in all 15 language sets", () => {
  const names = ["Tornado Warning", "Tornado Emergency", "Flash Flood Warning", "Flash Flood Emergency", "Snow Squall Warning", "Dust Storm Warning",
    "Hurricane Warning", "Storm Surge Warning", "Extreme Wind Warning", "Tsunami Warning"];
  assert.equal(Object.keys(TEMPLATES.languages).length, 15);
  for (const lang of Object.keys(TEMPLATES.languages)) {
    for (const n of names) {
      const p = n.includes("Emergency")
        ? alert({ event: n.replace("Emergency", "Warning"), description: n.toUpperCase() })
        : alert({ event: n });
      const f = fill(p, lang, { timeZone: "America/Chicago" });
      assert.equal(f.template, n);
      assert.doesNotMatch(f.text, /\[[A-Z ]+\]/, `${lang} ${n}`);
    }
  }
});

test("confirmed errors in the official text come with a note; others do not", () => {
  assert.equal(fill(alert(), "es").notes.length, 1);
  assert.match(fill(alert(), "es").notes[0], /EMERGENCY/);
  assert.equal(fill(alert(), "fr").notes.length, 0);
  assert.equal(fill(alert({ event: "Snow Squall Warning" }), "ko").notes.length, 1);
  assert.ok(AUDIT.findings.every((f) => ["error", "minor", "ok"].includes(f.verdict) && f.note));
});

test("sections reads both the WHAT/WHERE bullets and headings followed by bullet lists", () => {
  const a = sections({ description: "* WHAT...Snow. Total 6 inches.\n\n* WHERE...Hill County.\n\n* WHEN...Until 6 AM.", instruction: "Slow down.\nUse caution." });
  assert.deepEqual(a, { WHAT: "Snow. Total 6 inches.", WHERE: "Hill County.", WHEN: "Until 6 AM.", ACTIONS: "Slow down. Use caution." });
  const b = sections({ description: "IMPACTS...\n\n* Slick roads.\n\n* Low visibility." });
  assert.equal(b.IMPACTS, "Slick roads. Low visibility.");
});

test("facts turn tags into plain words", () => {
  const f = facts(alert({ parameters: { tornadoDetection: ["RADAR INDICATED"], maxHailSize: ["1.75"] }, severity: "Extreme", urgency: "Immediate" }), "America/Chicago");
  const by = Object.fromEntries(f.map((x) => [x.label, x.text]));
  assert.match(by["How it was detected"], /radar/i);
  assert.match(by["Largest hail"], /golf ball/);
  assert.equal(by["Urgency (NWS)"], "Act now");
});

test("eval truth: reads the until-time in the alert's own words", () => {
  const sent = "2026-12-16T20:00:00-06:00";
  assert.equal(new Date(untilInstant("Tornado Warning until 845 PM CST", sent)).toISOString(), "2026-12-17T02:45:00.000Z");
  assert.equal(new Date(untilInstant("IN EFFECT UNTIL 6 AM CST THURSDAY", sent)).toISOString(), "2026-12-17T12:00:00.000Z");
  assert.equal(untilInstant("no time here", sent), null);
  assert.equal(weaTemplate("NWS: TORNADO EMERGENCY in this area"), "Tornado Emergency");
});
