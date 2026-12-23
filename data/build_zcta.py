"""Build data/zcta.csv.gz (ZIP code -> interior point) from the Census Bureau's 2024 ZCTA Gazetteer file.

The Gazetteer is public domain (US Census Bureau). ZCTAs approximate USPS ZIP codes; the point is the
Census "internal point", which lies inside the area. Usage:
    python -I data/build_zcta.py path/to/2024_Gaz_zcta_national.txt
"""
import csv, gzip, io, sys, pathlib

src = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).with_name("zcta.csv.gz")
rows = 0
buf = io.StringIO()
with src.open(encoding="utf-8") as f:
    r = csv.reader(f, delimiter="\t")
    head = [h.strip() for h in next(r)]
    i, la, lo = head.index("GEOID"), head.index("INTPTLAT"), head.index("INTPTLONG")
    for row in r:
        z = row[i].strip()
        if len(z) != 5 or not z.isdigit():
            continue
        buf.write(f"{z},{float(row[la]):.4f},{float(row[lo]):.4f}\n")
        rows += 1
with gzip.open(out, "wt", encoding="utf-8", compresslevel=9) as g:
    g.write(buf.getvalue())
print(rows, "ZCTAs ->", out, out.stat().st_size, "bytes")
