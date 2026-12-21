"""Compare the shipped asteroid period and reference data with public archives.

Use an empty external cache for a fresh run. No shape or period is replaced.
"""
import argparse
from collections import defaultdict
import csv
import html
import json
from pathlib import Path
import re
from urllib.parse import quote

from asteroid_audit import DAMIT, ROOT, download

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("cache", type=Path)
parser.add_argument("--write", action="store_true", help="write reviewed DAMIT flags and Gaia period comparisons")
args = parser.parse_args()
args.cache.mkdir(parents=True, exist_ok=True)
spin = {181, 241, 346, 358, 366, 397, 410, 429, 449, 496, 513}


def rows(name, url):
    with download(args.cache, name, url).open(encoding="utf-8-sig") as stream:
        return list(csv.DictReader(stream))


def verify(condition, message):
    if not condition:
        raise ValueError(message)


src = ROOT / "dist"
catalog = {int(n): json.loads(v) for n, v in re.findall(
    r"^  (\d+): (.*),$", (src / "damit-catalog.js").read_text(), re.M
)}
belt = json.loads((src / "belt-data.js").read_text().split("export default ")[1].strip()[:-1].replace(",\n]", "]"))
verify(len(belt) == 480 and len(catalog) == 454, "Check cohort sizes or catalog format")
jpl = ("https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=pdes,name,rot_per"
       "&sb-ns=n&sb-kind=a&sb-class=MBA&sort=spkid&limit=951&full-prec=1")
sbdb = json.loads(download(args.cache, "sbdb.json", jpl).read_text())
verify(sbdb["fields"] == ["pdes", "name", "rot_per"], "SBDB fields changed")
periods = {int(n): (name, value) for n, name, value in sbdb["data"]}
for body in belt:
    name, value = periods[body[0]]
    verify(name == body[1] and round(float(value), 5) == body[10], f"Review JPL record {body[0]}")

export = DAMIT + "exports/table/"
joins = defaultdict(set)
for r in rows("joins.csv", export + "asteroid_models_references"):
    joins[int(r["asteroid_model_id"])].add(int(r["reference_id"]))
refs = {int(r["id"]): r for r in rows("references.csv", export + "references")}
quality = []
for number, (mid, hours, papers, *other) in catalog.items():
    verify({i for i, _ in papers} == joins[mid], f"Review changed citations for model {mid}")
    for key, label in papers:
        expected = f"{refs[key]['author_short']} ({refs[key]['year']})"
        verify(label == expected, f"Review citation {label} for model {mid}")
    if papers and number not in spin:
        continue
    # Check absent links on individual records before reporting a gap.
    page = download(args.cache, f"{mid}.html", DAMIT + f"asteroid_models/view/{mid}")
    raw = page.read_text(errors="replace")
    text = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", raw)).split())
    name = periods[number][0]
    verify(f"ID {mid} Asteroid ({number}) {name} " in text, f"Object mismatch for {mid}")
    verify(float(re.search(r"var period = Number\(([\d.]+)\)", raw)[1]) == hours,
           f"Review DAMIT sidereal period for {mid}")
    verify(bool(papers) or "(No references)" in raw, f"Check missing reference for {mid}")
    flag = float(re.search(r"Quality Flag ([0-9.]+) Nonconvex", text)[1])
    version = re.search(r"Version (\d{4}-\d{2}-\d{2}) Comment", text)[1]
    verify(0 <= flag <= 5, f"Review quality flag for {mid}")
    quality.append(f"  {mid}: {flag:g}, // ({number}) {name} · {version}\n")

adql = ("SELECT number_mp,denomination,spin_period,spin_period_error,phot_inversion_flags "
        "FROM gaiadr4.sso_source WHERE number_mp IN (" + ",".join(map(str, sorted(spin))) + ")")
url = "https://gea.esac.esa.int/tap-server/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=csv&QUERY="
gaia = {int(r["number_mp"]): r for r in rows("gaia.csv", url + quote(adql))}
verify(gaia.keys() == spin, "Gaia review cohort changed")
fits = (src / "belt-fits.js").read_text()
for number, row in sorted(gaia.items()):
    name, rotation = periods[number]
    verify(row["denomination"].casefold() == name.casefold(), f"Gaia name mismatch for {number}")
    verify(row["spin_period"] == "" or float(row["spin_period"]) > 0, f"Review Gaia period for {number}")
    if number in (397, 429):
        model = re.search(rf"^  {number}: ratios\(([^)]*)\)", fits, re.M)
        verify(round(float(row["spin_period"]), 6) == float(model[1].split(",")[4]),
               f"Review Gaia period for {number}")
    print(number, name, "SBDB", rotation, "Gaia", row["spin_period"] or "blank",
          "flag", row["phot_inversion_flags"])

result = ("// DAMIT quality flag by model ID · CC BY 4.0 · scripts/asteroid-provenance.py\n"
          "// Models without linked studies and models flagged for period review. Dates are model versions.\n"
          "// https://damit.cuni.cz/projects/damit/pages/documentation\n"
          "export const damitQuality = {\n" + "".join(quality) + "};\n")
output = src / "damit-quality.js"
print(len(belt), "JPL records,", len(catalog), "DAMIT citation sets,", len(quality), "individual models")
if args.write:
    output.write_text(result)
else:
    verify(output.read_text() == result, "Quality metadata changed. Inspect before using --write.")

# Preserve a missing estimate separately from zero. Quality flags belong
# to the fit, not to the JPL record or the selected DAMIT shape.
review = {}
for number in sorted(spin):
    row = gaia[number]
    review[number] = {
        "hours": round(float(row["spin_period"]), 6) if row["spin_period"] else None,
        "flag": int(row["phot_inversion_flags"]),
    }
result = ("// Gaia DR4 sso_source · spin_period (h) and phot_inversion_flags.\n"
          "// Reproduce with scripts/asteroid-provenance.py. A null period means the field is empty.\n"
          "export const gaiaSpin = " + json.dumps(review, indent=2) + ";\n")
output = src / "rotation-review.js"
if args.write:
    output.write_text(result)
else:
    verify(output.read_text() == result, "Review updated Gaia period comparisons before using --write.")
