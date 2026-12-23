# Audit of the FCC's official multilingual templates

Source: FCC DA 25-12, Appendices C and D (docs.fcc.gov/public/attachments/DA-25-12A1.docx).
That gives 18 templates in 14 languages. Chinese comes in two scripts, so there are 15 text sets and 252 translated texts.

`eval/audit.js` runs the three checks frozen in `eval/README.md` and raised **29 flags**.
I read every flagged text beside the English template. The texts are in `eval/reports/audit-flags.json`.
I also read the opening of the 11 templates that NWS alerts use, in every language, and compared each warning with its emergency counterpart. That reading turned up eight more issues, and their verdicts are marked "found by reading".

Each issue gets one of three verdicts:

| Verdict | Meaning | Count |
|---|---|---|
| error | The text tells a reader something the English does not, and they could act on it. Heedline shows a note beside the text. | 8 issues: 6 from 7 flags, 2 found by reading |
| minor | Wording or field differences that do not change what to do. | 21 issues: 15 from 15 flags, 6 found by reading |
| ok | Flagged by the automated check, but correct. | 7 flags |

These verdicts rest on the specific words quoted below, checked against dictionaries and against the paired emergency text in the same language. No native speaker has reviewed them. **A native speaker should confirm every verdict before anyone relies on this audit beyond this demo.**

The protocol (`eval/README.md`) keeps a "needs a native speaker" verdict for flags that can't be judged confidently. No error landed there, because each one rests on one of two kinds of evidence:
- a mechanical fact: an identical headline, or a missing or repeated field;
- a single word quoted below with its dictionary meaning (EMERGENCIA, EMERGÊNCIA, обнаружен, 주의보).

None of them depends on a judgement of tone or fluency.

## Errors (shown to readers)

### Spanish — Tornado Warning reads as a Tornado Emergency
- English: "A TORNADO WARNING is in effect…"
- Official Spanish: "UNA EMERGENCIA POR TORNADO está en efecto en [LOCATION] hasta [TIME]. Un tornado se ha detectado en esta área. Es una situación con peligro de muerte."
- The Spanish warning uses the emergency's name ("UNA EMERGENCIA POR TORNADO"). It also claims "a tornado has been detected in this area", a sentence that appears only in the English *emergency* template. Many tornado warnings are issued on radar indication alone.
- Spanish is the most-used language on the list.

### Russian — Tornado Warning claims a tornado was detected (found by reading)
- Official Russian: "…объявлено ПРЕДУПРЕЖДЕНИЕ О ТОРНАДО. В зоне, где вы находитесь, обнаружен торнадо."
- The second sentence means "A tornado has been detected in the zone where you are". The English warning makes no detection claim.
- The automated similarity check did not catch this one, because the Russian name stays "warning".

### Spanish — Flash Flood Warning reads as a Flash Flood Emergency
- Official Spanish: "UNA EMERGENCIA POR INUNDACIÓN REPENTINA está en efecto… La situación es extremadamente peligrosa"
- The Spanish emergency template has the same name, apart from a missing accent: "UNA EMERGENCIA POR INUNDACION REPENTINA".

### Portuguese — Flash Flood Warning says "emergency"
- Official Portuguese warning: "Um ALERTA DE EMERGÊNCIA DE INUNDAÇÕES REPENTINAS… Esta é uma situação extremamente perigosa"
- Official Portuguese emergency: "Um AVISO DE EMERGÊNCIA DE INUNDAÇÕES REPENTINAS…"
- The two differ by one word, and the warning has the emergency's "extremely".

### Korean — Flash Flood Warning and Flash Flood Emergency share one name
- Warning: "돌발 홍수 비상경보가 발효 중입니다. 이는 위험하고…"
- Emergency: "돌발 홍수 비상경보가 발효 중입니다. 이는 매우 위험하고…"
- The headline is identical. The only difference is 매우 ("very"), and it sits in the second sentence of the emergency. 비상경보 reads as "emergency alert".

### Korean — Snow Squall Warning is named an advisory (found by reading)
- Official Korean: "[LOCATION]에 [TIME]까지 대설 주의보가 발효 중입니다."
- 대설 주의보 is "heavy snow advisory". In Korea's own weather warnings, 주의보 is the advisory level and 경보 is the warning level. Every other Korean warning template here uses 경보, for example 토네이도 경보 and 먼지 폭풍 경보.
- A snow squall warning means near-zero visibility within minutes. Calling it an advisory understates the danger.

### German — Hazardous Materials Warning drops the place and time
- English: "HAZARDOUS MATERIALS were released at [TIME] in [LOCATION]… LEAVE areas near [LOCATION]."
- Official German: "In Ihrer Region sind gefährliche Stoffe freigesetzt worden… VERLASSEN Sie diesen Bereich."
- The German text has no [LOCATION] and no [TIME]. A German reader is not told where or when the release happened.

### Russian — Hazardous Materials Warning drops the time
- Official Russian: "в зоне [LOCATION] произошел ВЫБРОС ОПАСНЫХ МАТЕРИАЛОВ."
- The text has no [TIME], so the reader is not told when the release happened.

## Minor (listed, not shown)

| Language | Template | Finding |
|---|---|---|
| hi | Tornado Warning, Tornado Emergency | Uses तूफान ("storm") rather than a word for tornado. The shelter instructions are the tornado ones (found by reading). |
| hi | Snow Squall Warning | Named a snowfall warning (बर्फबारी की चेतावनी). The instructions match (found by reading). |
| ar | Flash Flood Warning | Says خطير للغاية ("extremely dangerous"). The name differs from the emergency (found by reading). |
| ko | Extreme Wind Warning | Typo "[LOCATION]에역에", and it is named 강풍 경보, the ordinary strong-wind warning (found by reading). |
| it | Flash Flood Warning | "ALLERTA ALLUVIONE IMMEDIATA" is distinct from "EMERGENZA…", but the text says "estremamente pericolosa" (extremely dangerous) where the English says "dangerous". |
| de | Flash Flood Warning | STURZFLUTWARNUNG is distinct from STURZFLUTNOTSTAND, but the text says "äußerst gefährliche" (extremely). |
| fr | Flash Flood Warning | AVIS is distinct from RISQUE, but the text says "extrêmement dangereuse". |
| hi | Flash Flood Warning | चेतावनी is distinct from आपात स्थिति, but the text says "अत्यधिक खतरनाक" (extremely). |
| ru | Tsunami Warning | "до [TIME]" appears twice, so the end time is repeated. |
| ko | Severe Thunderstorm Warning | No [SENDING AGENCY]. |
| ko | Fire Warning | No [SENDING AGENCY]. |
| it | Test Alert | No [SENDING AGENCY]. |
| de | Severe Thunderstorm Warning | Typo "Ëine", and no colon after the agency (found by reading). |
| ar, tl | 911 Outage Alert | Adds "until [TIME]", which the English template does not have. |
| it | Avalanche Warning, Hazardous Materials Warning | "LEAVE areas near [LOCATION]" becomes "leave this area". |
| it, ht | Fire Warning | Drops "LEAVE areas near [LOCATION]". The earlier "evacuate now" sentence remains. |
| pt | Avalanche Warning | "LEAVE areas near [LOCATION]" becomes "leave this area". |

## OK (false positives)

| Language | Template | Why it is right |
|---|---|---|
| fr, de, ru | Severe Thunderstorm Warning | "80 mile per hour" is converted to 130, 128 and 129 km/h. |
| zh-Hans | Flash Flood Warning | 警报 (warning) vs 紧急状态 (state of emergency); 危险 vs 极其危险. |
| zh-Hant | Flash Flood Warning | 預警 vs 緊急狀態; 危險 vs 極度危險. |
| ht | Flash Flood Warning | AVÈTISMAN vs IJANS; danjere vs trè danjere. |
| tl | Flash Flood Warning | BABALA vs EMERGENCY; mapanganib vs lubhang mapanganib. |

The warning-vs-emergency check flags a pair when the translated warning is closer to its emergency than the English warning is. The English pair differs by only two words, so this check is noisy for short texts. I read all 12 of its flags and confirmed 4 as errors.

## What the errors mean in practice

From June 12, 2028, carriers must be able to show these templates in the phone's language. Most tornado and flash flood warnings in a year are warnings, not emergencies: in 2025 there were 3,004 tornado warnings against 10 tornado emergencies, and 5,175 flash flood warnings against 55 emergencies (`eval/reports/coverage-2025.json`).

If the texts are not corrected, a phone set to Spanish could show "EMERGENCIA" for every one of those warnings. The word would lose its meaning on the rare day it is true.
