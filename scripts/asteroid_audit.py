"""Re-check the 87 belt entries that lacked a mesh in f4c25da.

Usage: python3 scripts/asteroid_audit.py /path/to/fresh-cache
The CSV is evidence for review. It never switches the deployed models.
"""
import csv
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
DAMIT = "https://damit.cuni.cz/projects/damit/"
JPL = ("https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=pdes,name,class,epoch,equinox,"
       "a,e,i,om,w,ma,n,diameter,rot_per,albedo,spec_B,spec_T&sb-ns=n&sb-kind=a"
       "&sb-class=MBA&sort=spkid&limit=951&full-prec=1")
ADQL = ("SELECT number_mp,denomination,spin_period,spin_period_error,ba_ratio,"
        "ba_ratio_error,ca_ratio,ca_ratio_error,ba_ratio2,ca_ratio2,pole_long,"
        "pole_lat,phot_inversion_flags,n_photometry_transits FROM gaiadr4.sso_source "
        "WHERE number_mp BETWEEN 1 AND 951")
GAIA = "https://gea.esac.esa.int/tap-server/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=csv&QUERY=" + quote(ADQL)
# Fixed cohort. Do not let an update to the selection logic hide a missing row.
COHORT = [32,57,58,61,75,77,78,81,90,92,96,101,102,111,113,128,141,142,143,
          145,169,170,177,181,185,194,197,198,200,203,205,211,224,228,241,259,
          266,268,284,285,288,294,298,307,308,309,316,318,324,328,330,339,344,
          346,348,358,359,363,369,375,379,392,393,397,398,411,422,428,429,431,
          451,452,457,459,463,465,467,469,477,479,488,491,493,494,506,510,951]


def download(cache, name, url):
    path = cache / name
    if not path.exists():
        tmp = path.with_suffix(path.suffix + ".part")
        subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location",
                        "--proto", "=https", "--max-time", "100", "--retry", "2",
                        url, "-o", str(tmp)], check=True)
        tmp.replace(path)
        time.sleep(0.5)
    return path


def models(page, n, name):
    # A number can also match a designation. Require number AND canonical name.
    if "No models found." in page:
        return []
    parts = page.split('class="damit-asteroid-row"')[1:]
    items = []
    for part in parts:
        if not re.search(r'>\(' + str(n) + r'\) ' + re.escape(name) + '<', part, re.I):
            continue
        for row in part.split('class="damit-model-row"')[1:]:
            mid = int(re.search(r"/asteroid_models/view/(\d+)", row)[1])
            source = re.search(r'href="(/projects/damit/stored_files/open/\d+/shape.txt)"', row)[1]
            cols = [html.unescape(re.sub(r"<[^>]+>", "", x)).strip()
                    for x in re.findall(r"<td>(.*?)</td>", row, re.S)]
            lon, lat, period = map(float, cols[1:4])
            if not (0 <= lon <= 360 and -90 <= lat <= 90 and period > 0):
                raise ValueError(f"invalid orientation for {n}")
            items.append((mid, source, lon, lat, period))
    if not items:
        raise ValueError(f"Unrecognized DAMIT result for {n} {name}")
    return items


def snapshot(cache):
    cache.mkdir(parents=True, exist_ok=True)
    raw = json.loads(download(cache, "sbdb.json", JPL).read_bytes())
    if raw["fields"] != JPL.split("fields=")[1].split("&")[0].split(","):
        raise ValueError("JPL schema changed")
    rows = {int(x[0]): x for x in raw["data"]}
    source = (ROOT/"dist/belt-data.js").read_text()
    belt = json.loads(source.split("export default ")[1].strip()[:-1].replace(",\n]", "]"))
    epoch = float(re.search(r"elementJD = ([0-9.]+);", source)[1])
    for entry in belt:
        r = rows[entry[0]]
        current = [int(r[0]), r[1], *[round(float(v), p) for v, p in
                   zip(r[5:15], (8, 8, 6, 6, 6, 6, 10, 3, 5, 5))]]
        if current != entry or float(r[3]) != epoch or r[2] != "MBA" or r[4] != "J2000":
            raise ValueError(f"Review JPL update for {entry[:2]} with scripts/belt-sample.py")
    with download(cache, "gaia.csv", GAIA).open(encoding="utf-8-sig") as f:
        gaia = {int(r["number_mp"]): r for r in csv.DictReader(f)}
    results, matches = [], []
    for n in COHORT:
        row, g = rows[n], gaia[n]
        name = row[1]
        if name.casefold() != g["denomination"].casefold():
            raise ValueError(f"Identity mismatch for {n}")
        page = download(cache, f"d{n}.html", DAMIT+"?q="+str(n)).read_text()
        candidates = models(page, n, name)
        for mid, path, lon, lat, hours in candidates:
            raw = download(cache, f"{n}-{mid}.txt", "https://damit.cuni.cz"+path).read_bytes()
            matches.append(dict(number=n, model=mid, path=path, pole=[lon,lat],
                                hours=hours, sha256=hashlib.sha256(raw).hexdigest()))
        results.append([n, name, row[12].strip(), row[13].strip(),
                        " ".join(str(m[0]) for m in candidates) or "none",
                        *[g[field] for field in ["phot_inversion_flags", "spin_period",
                          "ba_ratio", "ca_ratio", "ba_ratio_error", "ca_ratio_error"]]])
    (cache/"matches-audit.json").write_text(json.dumps(matches, indent=2))
    with (ROOT/"research/asteroid-audit.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["number", "name", "jpl_diameter_km", "jpl_period_h",
                         "damit_candidates", "gaia_flags", "gaia_signed_period_h",
                         "gaia_b_a", "gaia_c_a", "gaia_b_a_error", "gaia_c_a_error"])
        writer.writerows(results)
    print(len(belt), "JPL records checked,", len(results), "targets,", len(matches), "solutions")


if __name__ == "__main__":
    snapshot(Path(sys.argv[1]))
