import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handle } from "../src/http.js";
import { explain, sortAlerts } from "../src/explain.js";
import { zipPoint } from "../src/nws.js";

const SAMPLES = JSON.parse(readFileSync(new URL("../data/samples.json", import.meta.url), "utf8"));
const get = (path, query = "", ip = "test") => handle({ method: "GET", path, query, ip });

test("samples come back explained: official text where a template exists, none otherwise", async () => {
  const r = await get("/api/samples");
  assert.equal(r.status, 200);
  const { alerts, templates } = JSON.parse(r.body);
  assert.equal(templates.length, 18);
  const tor = alerts.find((a) => a.event === "Tornado Warning");
  assert.equal(tor.official.length, 15);
  assert.equal(tor.official.find((o) => o.lang === "es").notes.length, 1);
  assert.equal(tor.official.find((o) => o.lang === "ar").dir, "rtl");
  const winter = alerts.find((a) => a.event === "Winter Storm Warning");
  assert.equal(winter.official, null);
  assert.ok(winter.sections.some((s) => s.label === "What to do"));
});

test("ZIP codes resolve from the bundled Census table", () => {
  const [lat, lon] = zipPoint("79401");
  assert.ok(lat > 33 && lat < 34 && lon < -101 && lon > -102);
  assert.throws(() => zipPoint("7940"), /5-digit/);
  assert.throws(() => zipPoint("00000"), /isn't in the Census list/);
});

test("lookup: point, then alerts, most serious first (network mocked)", async (t) => {
  const tornado = SAMPLES[0].alert;
  const winter = SAMPLES.find((s) => s.alert.event === "Winter Storm Warning").alert;
  t.mock.method(globalThis, "fetch", async (url) => {
    const u = String(url);
    const body = u.includes("/points/") ? { properties: { timeZone: "America/Chicago", relativeLocation: { properties: { city: "Chickasha", state: "OK" } } } }
      : { features: [{ properties: { ...winter, status: "Actual" } }, { properties: { ...tornado, status: "Actual" } }, { properties: { ...tornado, id: "x", status: "Test" } }] };
    return new Response(JSON.stringify(body), { status: 200 });
  });
  const r = await get("/api/alerts", "lat=35.05&lon=-97.94");
  assert.equal(r.status, 200);
  const j = JSON.parse(r.body);
  assert.equal(j.place, "Chickasha, OK");
  assert.deepEqual(j.alerts.map((a) => a.event), ["Tornado Warning", "Winter Storm Warning"]); // the Test message is dropped
  assert.match(j.alerts[0].ends, /CST/);
});

test("bad input gets a plain error, not a crash", async () => {
  assert.equal((await get("/api/alerts", "zip=abc")).status, 422);
  assert.equal((await get("/api/alerts", "")).status, 422);
  assert.equal((await get("/api/alerts", "lat=999&lon=0")).status, 422);
});

test("static files are served and nothing outside the web folder is", async () => {
  const home = await get("/");
  assert.equal(home.status, 200);
  assert.match(home.headers["content-security-policy"], /default-src 'self'/);
  assert.equal((await get("/../package.json")).status, 404);
  assert.equal((await get("/%2e%2e/data/samples.json")).status, 404);
  assert.equal((await get("/%E0%A4%A")).status, 404);
});

test("explain marks ended alerts and sorts template alerts first", () => {
  const a = explain(SAMPLES[0].alert, { timeZone: "America/Chicago", now: Date.parse("2027-01-01") });
  assert.equal(a.status, "ended");
  const sorted = sortAlerts([{ template: null, severity: "Extreme" }, { template: "Tornado Warning", severity: "Extreme" }]);
  assert.equal(sorted[0].template, "Tornado Warning");
});
