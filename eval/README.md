# Evaluation protocol (frozen before any explainer code)

Heedline puts National Weather Service alerts into the FCC's official multilingual Wireless Emergency Alert
templates, explains each alert in plain English, and says plainly when no official translation exists. This file
fixes what is measured and how, before the code that is measured exists.

## Data

- **Official templates.** The FCC's Multilingual WEA Implementation Report and Order (DA 25-12, 40 FCC Rcd 43),
  Appendix C (English) and Appendix D: 18 alert templates in 13 languages besides English, with Chinese in
  simplified and traditional script. That makes 15 sets and 270 texts, parsed from the FCC's .docx cell by
  cell into `data/templates.json` (`data/build_templates.py`, source SHA-256 recorded in the file). Wireless
  carriers must support these templates by June 12, 2028 (FCC DA 25-1078 and DA 26-78).
- **Live alerts.** Every alert the NWS API (`api.weather.gov/alerts`) still held on 2026-12-23: 13,169 CAP
  alerts sent between 2026-12-15 and 2026-12-22, saved with their properties
  (`data/nws-alerts-2026-12-15_22.json.gz`, public domain).
  - **Dev:** the 4,197 alerts sent before 2026-12-19 00:00 UTC.
  - **Test:** the 8,972 sent after that. They include 36 alerts that went to phones as Wireless Emergency
    Alerts (`CMAMtext`). Test is run once, after the explainer is frozen.
- **A year of warnings.** The Iowa Environmental Mesonet archive of NWS VTEC events for 2025 (`scripts/fetch_iem.sh`),
  used only to count how often each kind of alert is issued.

## Measures

### A. Audit of the official templates (all 270 texts)

Automatic checks against the English template of the same name:

1. **Fill-in fields.** `[SENDING AGENCY]`, `[LOCATION]`, `[TIME]` and `[URL]` appear the same number of times.
2. **Numbers.** Every number in the English text (such as 80 for wind speed or 911) appears in the translation.
3. **Warning vs emergency.** NWS uses "warning" and "emergency" for different levels of danger, and the English
   emergency templates add a sentence the warnings don't have ("Tornado spotted in this area. This is a
   life-threatening situation."). For the tornado and flash flood pairs, a translation is flagged when its
   warning text is more similar to its emergency text than the English pair is (Ratcliff/Obershelp character
   similarity, the algorithm behind Python's difflib, without its junk heuristic), by more than
   0.10, or when the warning is at least 95% as long as the emergency.

Every flag is then read and judged by hand, and recorded with the quoted text in `eval/audit.md`. Languages the
author can't judge confidently are marked "needs a native speaker" rather than called errors.

### B. How many alerts have an official translation (2025)

Unique 2025 VTEC events from the IEM archive (one per office, phenomenon, significance and event number; an
event counts as an emergency or destructive if any of its rows is tagged so), mapped to templates by this frozen rule:

| NWS alert | Template |
|---|---|
| Tornado Warning (TO.W) | Tornado Emergency if tagged emergency, else Tornado Warning |
| Flash Flood Warning (FF.W) | Flash Flood Emergency if tagged emergency, else Flash Flood Warning |
| Severe Thunderstorm Warning (SV.W) | Severe Thunderstorm Warning only with the DESTRUCTIVE damage tag (the template states 80 mph winds) |
| Snow Squall (SQ.W), Dust Storm (DS.W), Hurricane (HU.W), Storm Surge (SS.W), Extreme Wind (EW.W), Tsunami (TS.W) Warnings | the template of the same name |
| everything else | none |

Reported: the share of warnings, and of all alerts (warnings, watches, advisories and statements), that have an
official template.

### C. The explainer on held-out live alerts (test split, run once)

Only alerts with messageType Alert or Update are used (cancellations aren't shown as active alerts).

1. **The time in "until [TIME]".** Ground truth is the alert's own wording: the last "UNTIL / TO / THROUGH /
   EXPIRES AT <time> <zone> [day]" in its NWS headline (or, for WEA alerts, the long WEA text), resolved to an
   instant as the first such local time at or after the alert was sent (and on that weekday if one is named).
   Score: the share of alerts with such wording where the instant Heedline fills in equals it to the minute.
   Baseline: the CAP `expires` field, which a naive reader would use. Alerts with no parseable time are counted
   and left out.
2. **The right template.** (a) For every alert sent to phones as a WEA, the template must match the event named
   in the WEA text (for example "TORNADO WARNING" → Tornado Warning). (b) For every Tornado, Flash Flood and
   Severe Thunderstorm Warning, the emergency or destructive choice must match the alert text ("TORNADO
   EMERGENCY", "FLASH FLOOD EMERGENCY", "THUNDERSTORM DAMAGE THREAT...DESTRUCTIVE").
3. **Complete fills.** For every test alert with a template, in all 15 language sets: no `[...]` field is left,
   and the location and the time Heedline chose both appear in the text.
4. **Plain-English sections.** The share of alerts whose description uses NWS's bulleted structure
   (`* WHAT...`, `* WHERE...`, `* WHEN...`, `* IMPACTS...`, or `HAZARD...`, `SOURCE...`, `IMPACT...`) where
   Heedline extracts every section present.

## What these numbers don't show

- **Whether a translation reads well to native speakers.** Heedline doesn't translate anything. It shows the FCC's
  official text. The audit can flag structural problems, but only native speakers can judge wording.
- **Alerts without a template.** These are the large majority (measure B). For them Heedline shows the English
  text in plain sections and says that no official translation exists. It does not machine-translate life-safety
  instructions.
- **Eight days in December.** The live test window is short and winter-heavy: tornado, snow squall and dust storm
  warnings appear, but no hurricane or tsunami warnings.
