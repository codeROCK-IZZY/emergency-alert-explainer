#!/usr/bin/env bash
# Download the Iowa Environmental Mesonet archive of 2025 NWS VTEC events (CSV, about 90 MB) to data/raw/.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data/raw
curl -sS --max-time 900 -o data/raw/warnings-2025.csv \
  "https://mesonet.agron.iastate.edu/cgi-bin/request/gis/watchwarn.py?year1=2025&month1=1&day1=1&hour1=0&minute1=0&year2=2026&month2=1&day2=1&hour2=0&minute2=0&accept=csv"
wc -l data/raw/warnings-2025.csv
