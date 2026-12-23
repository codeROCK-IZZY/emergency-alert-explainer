# Heedline

**Weather alerts in the official words, in your language.** Heedline finds the National Weather Service alerts in effect where you are. It shows each one in the FCC's approved translation, in 13 languages plus English, and explains it in plain English. It never machine-translates safety instructions. When an alert has no official translation, Heedline says so.

**Live demo:** https://odzjsk3it4y57msjldpo5xa6iq0ezieb.lambda-url.us-east-1.on.aws/

![A tornado warning in Heedline, with the official Spanish text, a note that the Spanish calls it an emergency, and the plain-English sections beside it](docs/screenshot.png)

## Why

In January 2025 the FCC released official translations of 18 Wireless Emergency Alert templates (DA 25-12). The languages are Spanish, Chinese, Tagalog, Vietnamese, Arabic, French, Korean, Russian, Haitian Creole, German, Hindi, Portuguese and Italian. Phone carriers must be able to show them in a phone's language by June 12, 2028 (DA 25-1078, DA 26-78).

The NWS is also piloting AI translation of its forecasts. GAO-26-107680 (January 2026) found it covers products from about a quarter of forecast offices, in 5 languages.

That raises two questions I couldn't find answered anywhere:

1. **How much of what NWS actually sends do the 18 templates cover?** In 2025: **9,240 of 48,778 warnings (18.9%)**. Most warnings get no official translation. The largest single group is non-destructive severe thunderstorm warnings (23,108), because the template's text promises "DESTRUCTIVE 80 mile per hour winds".
2. **Are the official translations right?** Mostly. But **8 say something the English doesn't**, and two are for the most common warnings there are:
   - The Spanish **tornado warning** reads "UNA EMERGENCIA POR TORNADO… Un tornado se ha detectado en esta área". That is the *emergency* template's wording, with the emergency's "a tornado has been detected here".
   - The Spanish, Portuguese and Korean **flash flood warnings** read as flash flood *emergencies*. The Korean warning's headline is character for character the same as the emergency's.

   In 2025 NWS issued 3,004 tornado warnings and 10 tornado emergencies. If the Spanish text ships as written, every one of those 3,004 warnings would read as an emergency on a phone set to Spanish. Full audit: [eval/audit.md](eval/audit.md).

## What it does

- **Find the place.** Enter a ZIP code (Census ZCTA points, bundled) or a street address (Census geocoder), or share your location. The NWS API gives the point's time zone and the alerts in effect.
- **Pick the template** by a fixed rule:
  - Tornado and flash flood warnings become *emergencies* only when NWS tags them CATASTROPHIC or says so in the text.
  - Severe thunderstorm warnings use the template only when tagged DESTRUCTIVE.
  - Six other warnings map by name.
  - Everything else has no template.
- **Fill it in.** Heedline adds the sender, the area and the end time in the reader's language and time zone. The end time comes from CAP `ends`, not `expires`, which is when the *message* lapses.
- **Show the audit.** Where the official text has a confirmed error, a note sits beside it in plain English.
- **Explain the alert.** NWS's own WHAT / WHERE / WHEN / IMPACTS / HAZARD / SOURCE sections and instructions appear under plain labels. Tags become facts, for example "Seen on radar. Nobody has confirmed it on the ground yet", or "1.75 inches (golf ball size)".
- **Handle alerts with no template.** The page says so, and points readers who don't read English to people and local news in their language.

There's no model and no LLM in the loop. For life-safety text, the only acceptable translation is a vetted one.

## Results

The evaluation was frozen before any explainer code existed (commit `715c9a3`, [eval/README.md](eval/README.md)). The explainer was frozen in `73fd8ed`. The held-out split ran once, in `05a6045`.

### A. Audit of the 252 official translations

| | Count |
|---|---|
| Automated flags (fill-in fields, numbers, warning-vs-emergency similarity) | 29 |
| **Errors**, shown to readers | **8**: 6 from flags, 2 found by reading |
| Minor (wording, dropped "near [LOCATION]", a typo) | 21 |
| Flagged but correct (80 mph written as 130 km/h; distinct warning and emergency words) | 7 |

The 8 errors:
- Spanish tornado warning.
- Russian tornado warning, which claims a tornado was detected.
- Spanish, Portuguese and Korean flash flood warnings.
- Korean snow squall warning, which is named an *advisory* (주의보).
- German hazardous materials warning, which drops the place and time.
- Russian hazardous materials warning, which drops the time.

No native speaker has reviewed these verdicts yet. Each one rests on a mechanical fact (an identical headline, a missing field) or on one quoted word.

### B. Coverage, 2025 (Iowa Environmental Mesonet VTEC archive)

83,396 alert events; 9,240 (11.1% of all, 18.9% of warnings) have an official template.

| Template | 2025 events |
|---|---|
| Flash Flood Warning | 5,175 |
| Tornado Warning | 3,004 |
| Dust Storm Warning | 350 |
| Severe Thunderstorm Warning (destructive) | 326 |
| Snow Squall Warning | 316 |
| Flash Flood Emergency | 55 |
| Tornado Emergency | 10 |
| Tsunami Warning | 3 |
| Storm Surge Warning | 1 |

The most common alerts with no template:

| Alert | 2025 events |
|---|---|
| Severe thunderstorm warnings, not destructive | 23,108 |
| Flood advisories | 9,571 |
| Small craft advisories | 6,673 |
| Special marine warnings | 5,351 |
| Flood warnings | 2,787 |

### C. Held-out live alerts (8,441 alerts sent Dec 19–22, 2026, run once)

| Measure | Dev | **Test** |
|---|---|---|
| End time matches the alert's own "until…" wording | 79.1% | **77.7%** (4,693/6,042) |
| Baseline: CAP `expires` | 20.3% | 20.5% (1,241/6,042) |
| Same, for alerts that get an official template | 18/18 (baseline 5/18) | **87/87** (baseline 68/87) |
| Template matches what NWS sent to phones (WEA text) | 1/1 | 23/26 |
| Warning / emergency / destructive level matches the text | 6/6 | 194/205 |
| Official text fully filled in, 15 language sets | 720/720 | **1,590/1,590** |
| Structured sections parsed | 2,629/2,629 | **6,585/6,585** |

**What the misses are.** I read them after the run; the scores above are unchanged.
- **Template and level (14 misses, all one cause).** They are destructive severe thunderstorm warnings from Lubbock and Norman. NWS tagged them DESTRUCTIVE and sent "DESTRUCTIVE WIND STORM" to phones, and Heedline picked the destructive template. The frozen truth rule only looked for "DAMAGE THREAT...DESTRUCTIVE" in the text, and these alerts write "DESTRUCTIVE STORM FOR…". On reading, Heedline was right in all 14.
- **End time (1,349 misses).**
  - 1,225 are alerts whose headline names several hazard periods, mostly marine. An example is "GALE WARNING… UNTIL 6 AM… SMALL CRAFT ADVISORY IN EFFECT FROM…". The truth rule takes the last time in the headline, which often belongs to another hazard.
  - Of the remaining 124, most are rule limits: "MIDNIGHT… SUNDAY NIGHT" is read as the start of Sunday, and dual zones like "/9 AM CST/" are mis-paired.
  - About 16 are alerts whose CAP `ends` disagrees with their own headline. Heedline trusts `ends`, so those are real misses.
- The alerts that matter most, the ones with an official template, were 87/87 on time.

`eval/reports/test-breakdown.json` lists every count.

## Run it

```bash
npm ci
npm test                    # 17 tests, no network (NWS calls are mocked)
npm run serve               # http://localhost:8788
node src/cli.js --zip 73018 --lang es
node src/cli.js --sample 0 --lang ko      # a saved December 2026 alert

# Reproduce the evaluation
node eval/audit.js                        # A: flags (then read eval/audit.md)
bash scripts/fetch_iem.sh && node eval/coverage.js   # B
node eval/run.js --split dev              # C (test is held out: --split test --final)
```

The public demo runs on AWS Lambda's always-free tier. Run `bash scripts/build_lambda.sh` and then `bash scripts/deploy_lambda.sh`. The zip is 452 KB with no dependencies. Each address is limited to 60 lookups an hour, and nothing is stored.

## Layout

| Path | What |
|---|---|
| `src/heedline.js` | Template choice, end time, fill-in, section parsing, facts |
| `src/explain.js` | One alert, ready for the page: all 15 texts, notes, plain sections, NWS map color |
| `src/nws.js` | ZIP / address / point, then the NWS API, with a cache and a polite User-Agent |
| `src/http.js`, `server.js`, `lambda.js`, `cli.js` | API, local server, Lambda entry, command line |
| `src/web/` | The page (Public Sans, OFL) |
| `data/templates.json` | The FCC templates, parsed from DA-25-12A1.docx cell by cell (`build_templates.py`) |
| `data/audit.json` | Audit verdicts and the reader-facing notes |
| `data/zcta.csv.gz` | 33,791 ZIP areas and their interior points (Census 2024 Gazetteer, `build_zcta.py`) |
| `data/nws-alerts-2026-12-15_22.json.gz` | 13,169 NWS alerts, the dev and test sets |
| `eval/` | Frozen protocol, truth rules, runners, reports, audit |

## Limitations

- **This isn't an alert service.** It doesn't push anything. In an emergency, follow local officials and weather.gov.
- **The templates are short.** They carry the essentials (what, where, until when, what to do) but not storm details such as hail size or the towns in the path. Those appear in English only, on the right.
- **18 templates cover a minority of alerts.** Heedline doesn't fill that gap with machine translation, by design. The gap is reported, not hidden.
- **The audit is one reader's.** A native speaker of each language should review it before anyone relies on it.
- **Times come from CAP `ends`.** For about 16 of 8,441 held-out alerts, that disagreed with the alert's own headline.
- **ZIP codes are Census ZCTAs**, so PO-box-only ZIP codes aren't found. Use an address instead.
- **The audit covers the January 2025 template text.** The FCC may correct it before 2028. I found no corrections in the December 2025 Federal Register publication (2025-22434), its correction, or DA 26-78.

## Sources

- FCC, *Wireless Emergency Alerts: Multilingual Templates*, DA 25-12, 40 FCC Rcd 43 (Jan. 2025), Appendices C and D. https://docs.fcc.gov/public/attachments/DA-25-12A1.docx
- FCC DA 25-1078 and DA 26-78: compliance date of June 12, 2028. Federal Register 2025-22434 (Dec. 10, 2025) and its correction, 90 FR 59071.
- GAO-26-107680 (Jan. 2026), on the NWS's translation of its products.
- NWS API, https://www.weather.gov/documentation/services-web-api (public domain).
- Iowa Environmental Mesonet, NWS watch/warning archive, https://mesonet.agron.iastate.edu/ (2025 VTEC events).
- U.S. Census Bureau, 2024 Gazetteer ZCTA file, and the Census Geocoder.
- NWS hazard map colors, https://www.weather.gov/help-map.
- Public Sans, U.S. Web Design System, SIL Open Font License 1.1 (`src/web/fonts/OFL-PublicSans.txt`).

## License

MIT. The FCC templates, NWS alerts and Census data are U.S. government works.
