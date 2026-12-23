# Build data/templates.json from the FCC's Multilingual WEA Implementation Report and Order (DA 25-12),
# Appendices C (English) and D (13 languages; Chinese in two scripts). Run with the .docx downloaded from
# https://docs.fcc.gov/public/attachments/DA-25-12A1.docx (a US government work).
#   python -I data/build_templates.py DA-25-12A1.docx data/templates.json
import hashlib, json, re, sys, zipfile
from xml.etree import ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
CODES = {"English": "en", "Arabic": "ar", "Chinese (Simplified)": "zh-Hans", "Chinese (Traditional)": "zh-Hant", "French": "fr",
         "German": "de", "Haitian Creole": "ht", "Hindi": "hi", "Italian": "it", "Korean": "ko", "Portuguese": "pt",
         "Russian": "ru", "Spanish": "es", "Tagalog": "tl", "Vietnamese": "vi"}
NAMES = ["Tornado Emergency", "Tornado Warning", "Flash Flood Emergency", "Flash Flood Warning", "Severe Thunderstorm Warning",
         "Snow Squall Warning", "Dust Storm Warning", "Hurricane Warning", "Storm Surge Warning", "Extreme Wind Warning", "Test Alert",
         "Tsunami Warning", "Earthquake Warning", "Boil Water Advisory", "911 Outage Alert", "Avalanche Warning", "Fire Warning",
         "Hazardous Materials Warning"]
squash = lambda s: re.sub(r"[\s ]+", "", s).lower()
KEY = {squash(n): n for n in NAMES}

raw = open(sys.argv[1], "rb").read()
doc = ET.fromstring(zipfile.ZipFile(sys.argv[1]).read("word/document.xml"))
text = lambda el: "".join(t.text or "" for t in el.iter(W + "t"))
out, last = {}, ""
for el in doc.find(W + "body"):
    if el.tag == W + "p":
        t = text(el).strip()
        if t: last = t
    elif el.tag == W + "tbl":
        m = re.match(r"(.+?) Templates$", last)
        if not m or m.group(1) not in CODES: continue
        lang = CODES[m.group(1)]
        rows = {}
        for r in el.findall(W + "tr"):
            cells = [re.sub(r"[  ]+", " ", text(c)).strip() for c in r.findall(W + "tc")]
            if len(cells) < 2 or squash(cells[0]) not in KEY: continue
            rows[KEY[squash(cells[0])]] = cells[1]
        out[lang] = {"language": m.group(1), "templates": rows}
missing = {l: [n for n in NAMES if n not in v["templates"]] for l, v in out.items()}
assert all(not m for m in missing.values()), missing
json.dump({"source": "FCC DA 25-12, Multilingual WEA Implementation Report and Order (40 FCC Rcd 43), Appendices C and D",
           "url": "https://docs.fcc.gov/public/attachments/DA-25-12A1.docx", "sha256": hashlib.sha256(raw).hexdigest(),
           "templates": NAMES, "languages": out}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "languages x", len(NAMES), "templates")
