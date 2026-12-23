// Heedline page: find alerts for a place, show each in the chosen language's official text.
"use strict";

const LANGS = [["en", "English"], ["es", "Español"], ["zh-Hans", "简体中文"], ["zh-Hant", "繁體中文"], ["tl", "Tagalog"], ["vi", "Tiếng Việt"],
  ["ar", "العربية"], ["fr", "Français"], ["ko", "한국어"], ["ru", "Русский"], ["ht", "Kreyòl ayisyen"], ["de", "Deutsch"], ["hi", "हिन्दी"],
  ["pt", "Português"], ["it", "Italiano"]];
const ENGLISH_NAME = { en: "English", es: "Spanish", "zh-Hans": "Chinese (Simplified)", "zh-Hant": "Chinese (Traditional)", tl: "Tagalog",
  vi: "Vietnamese", ar: "Arabic", fr: "French", ko: "Korean", ru: "Russian", ht: "Haitian Creole", de: "German", hi: "Hindi", pt: "Portuguese", it: "Italian" };

const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v);
  }
  for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined) e.append(k);
  return e;
};

let lang = pickLang();
let shown = []; // alerts on screen, re-rendered when the language changes
let samples = [];
let templates = [];

function pickLang() {
  const saved = localStorage.getItem("heedline-lang");
  if (saved && LANGS.some(([c]) => c === saved)) return saved;
  for (const l of navigator.languages || [navigator.language || "en"]) {
    const t = l.toLowerCase();
    if (t.startsWith("zh")) return /hant|tw|hk|mo/.test(t) ? "zh-Hant" : "zh-Hans";
    if (t.startsWith("fil")) return "tl";
    const hit = LANGS.find(([c]) => t.split("-")[0] === c);
    if (hit) return hit[0];
  }
  return "en";
}

function renderLangs() {
  const list = $("#langlist");
  list.replaceChildren(...LANGS.map(([code, name]) => {
    const b = el("button", { type: "button", role: "radio", "aria-checked": String(code === lang), lang: code, class: "lang", "data-lang": code,
      tabindex: code === lang ? "0" : "-1" }, name);
    if (code !== "en") b.append(el("span", { class: "visually-hidden", lang: "en" }, ` (${ENGLISH_NAME[code]})`));
    b.addEventListener("click", () => setLang(code, true));
    return b;
  }));
  list.addEventListener("keydown", (e) => {
    const i = LANGS.findIndex(([c]) => c === lang);
    const next = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const n = LANGS[(i + next + LANGS.length) % LANGS.length][0];
    setLang(n, true);
  });
}

function setLang(code, focus) {
  lang = code;
  localStorage.setItem("heedline-lang", code);
  for (const b of document.querySelectorAll(".lang")) {
    const on = b.dataset.lang === code;
    b.setAttribute("aria-checked", String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  }
  for (const card of document.querySelectorAll(".alert")) {
    const a = shown.find((x) => x.id === card.dataset.id);
    if (a) card.querySelector(".official").replaceWith(officialBlock(a));
  }
}

function officialBlock(a) {
  const box = el("section", { class: "official", "aria-label": "Official text" });
  if (!a.official) {
    box.classList.add("none");
    box.append(
      el("h4", {}, `No official translation exists for ${/^[AEIOU]/.test(a.event) ? "an" : "a"} ${a.event}.`),
      el("p", {}, `The FCC translated 18 kinds of alert, and this isn't one of them. Heedline won't machine-translate safety instructions. `,
        lang === "en" ? "The National Weather Service's own words are on the right." : `In ${ENGLISH_NAME[lang]}, ask someone you trust or check local news in your language. The National Weather Service's own words, in English, are on the right.`),
      el("details", {}, el("summary", {}, "The 18 alerts that have official translations"), el("p", { class: "small" }, templates.join(", ") + ".")),
    );
    return box;
  }
  const t = a.official.find((x) => x.lang === lang) || a.official[0];
  box.append(
    el("h4", {}, lang === "en" ? "The FCC's official wording" : `The FCC's official ${ENGLISH_NAME[lang]} wording`),
    el("blockquote", { lang: t.lang, dir: t.dir, class: "words" }, t.text),
  );
  for (const n of t.notes) {
    box.append(el("div", { class: "note", role: "note" }, el("strong", {}, "Check this translation. "), n));
  }
  if (lang !== "en") {
    const en = a.official.find((x) => x.lang === "en");
    box.append(el("details", { class: "english" }, el("summary", {}, "Same message in English"), el("p", { lang: "en" }, en.text)));
  }
  box.append(el("p", { class: "small" }, `From the FCC template "${a.template}". Heedline filled in the sender, the place and the end time.`));
  return box;
}

function card(a) {
  const when = a.status === "ended" ? `Ended ${a.ends}` : a.status === "cancelled" ? "Cancelled" : a.status === "later" ? `Starts ${a.starts}, until ${a.ends}` : a.ends ? `Until ${a.ends}` : "";
  const art = el("article", { class: "alert", "data-id": a.id, style: null });
  art.style.setProperty("--hazard", a.color);
  const headId = `h-${Math.random().toString(36).slice(2, 9)}`;
  art.setAttribute("aria-labelledby", headId);
  art.append(
    el("div", { class: "band", "aria-hidden": "true" }),
    el("header", { class: "alert-head" },
      el("h3", { id: headId }, a.event),
      el("p", { class: "when" }, when),
      el("p", { class: "who" }, `${a.sender}${a.sample ? `, issued ${a.issued}` : ""}`),
      el("p", { class: "area" }, a.area)),
  );
  const plain = el("section", { class: "plain", "aria-label": "In plain English", lang: "en" });
  if (a.headline) plain.append(el("p", { class: "headline" }, a.headline));
  for (const s of a.sections) plain.append(el("h4", {}, s.label), el("p", {}, s.text));
  if (a.facts.length) plain.append(el("dl", { class: "facts" }, a.facts.map((f) => [el("dt", {}, f.label), el("dd", {}, f.text)])));
  if (a.wea) plain.append(el("p", { class: "small wea" }, "Phones in the area got this Wireless Emergency Alert, in English: ", el("q", {}, a.wea)));
  art.append(el("div", { class: "cols" }, officialBlock(a), plain));
  return art;
}

function show(alerts, heading) {
  shown = alerts;
  const box = $("#alerts");
  box.replaceChildren(el("h2", { class: "result-h", tabindex: "-1" }, heading), ...alerts.map(card));
  box.querySelector(".result-h").focus();
}

async function find(params) {
  const msg = $("#formmsg");
  msg.textContent = "Looking up alerts…";
  try {
    const r = await fetch(`/api/alerts?${new URLSearchParams(params)}`);
    const j = await r.json();
    if (!r.ok) { msg.textContent = j.error || "Something went wrong."; return; }
    msg.textContent = "";
    const n = j.alerts.length;
    const t = new Date(j.checked).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    show(j.alerts, n ? `${n} alert${n === 1 ? "" : "s"} in effect for ${j.place || "this location"}, as of ${t}` : `No weather alerts in effect for ${j.place || "this location"} as of ${t}.`);
  } catch {
    msg.textContent = "Couldn't reach Heedline. Check your connection and try again.";
  }
}

$("#find").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("#where").value.trim();
  if (!v) { $("#formmsg").textContent = "Enter a ZIP code or a street address."; $("#where").focus(); return; }
  find(/^\d{5}$/.test(v) ? { zip: v } : { address: v });
});

$("#locate").addEventListener("click", () => {
  const msg = $("#formmsg");
  if (!navigator.geolocation) { msg.textContent = "This browser can't share your location. Enter a ZIP code instead."; return; }
  msg.textContent = "Asking for your location…";
  navigator.geolocation.getCurrentPosition(
    (p) => find({ lat: p.coords.latitude.toFixed(4), lon: p.coords.longitude.toFixed(4) }),
    () => { msg.textContent = "Location wasn't shared. Enter a ZIP code instead."; },
    { timeout: 10000, maximumAge: 600000 },
  );
});

async function loadSamples() {
  const r = await fetch("/api/samples");
  const j = await r.json();
  samples = j.alerts;
  templates = j.templates;
  $("#samplelist").replaceChildren(...samples.map((a) => {
    const b = el("button", { type: "button", class: "sample" }, el("span", { class: "chip", "aria-hidden": "true" }), el("span", {}, a.event),
      el("span", { class: "small" }, a.area.split(";")[0] + (a.area.includes(";") ? " and nearby" : "")));
    b.querySelector(".chip").style.background = a.color;
    b.addEventListener("click", () => show([a], `Sample: ${a.event}, ${a.issued}`));
    return b;
  }));
  if (!shown.length) {
    shown = [samples[0]];
    $("#alerts").replaceChildren(el("h2", { class: "result-h" }, `Sample: ${samples[0].event}, ${samples[0].issued}`), card(samples[0]));
  }
}

renderLangs();
loadSamples();
