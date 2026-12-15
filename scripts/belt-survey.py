"""Rebuild Gaia colors and the additional survey mesh from a review cache."""

import csv
import hashlib
import json
import math
from pathlib import Path
import sys
import tarfile
from urllib.parse import quote

from asteroid_audit import ROOT, download
from shape_pack import packed

TAP = "https://gea.esac.esa.int/tap-server/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=csv&QUERY="
SPECTRA = "SELECT s.number_mp,s.denomination,s.n_spectra,r.wavelength,r.reflectance_spectrum,r.reflectance_spectrum_error,r.reflectance_spectrum_flag FROM gaiadr4.sso_source AS s JOIN gaiadr4.sso_reflectance_spectrum AS r ON s.source_id=r.source_id WHERE s.number_mp BETWEEN 1 AND 951"
OBS = "SELECT s.number_mp,o.transit_id,o.epoch,o.ra,o.dec,o.g_mag,o.g_mag_reduced,o.g_flux,o.g_flux_error,o.phase_angle,o.x_gaia,o.y_gaia,o.z_gaia,o.position_angle_scan,o.angular_size,o.angular_size_error FROM gaiadr4.sso_source AS s JOIN gaiadr4.sso_observation AS o ON s.source_id=o.source_id WHERE s.number_mp IN (288,294,358,379,422,457,465,469)"
VIZ = "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J/A%2BA/707/A131&-out.max=9000"
BASE = "https://zenodo.org/records/22812438/files/"
cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
targets = [288, 294, 358, 379, 422, 457, 465, 469]


def archive(filename, remote, checksum):
    path = download(cache, filename, BASE + remote + "?download=1")
    if hashlib.md5(path.read_bytes()).hexdigest() != checksum:
        raise ValueError("Zenodo archive changed, review before packing")
    return path


full = archive("spinr", "spin_results", "86011fca86a4a1f20806feb1450ffdb7")
partial = archive("spinp", "spin_results_partial", "ea9b8b1a1e69f759d876c3b5f3bdfe8f")
mesh = archive(
    "partial.tar.gz", "shape_models_partial.tar.gz", "1fb7c9baa642655b94b642362084f2ca"
)
viz = download(cache, "tapUS", VIZ)
spectra = download(cache, "spectra", TAP + quote(SPECTRA))
obs = download(cache, "gobs", TAP + quote(OBS))
spins = [
    r.split()[:4]
    for path in [full, partial]
    for r in path.read_text().splitlines()[1:]
    if r[:6].strip()
]
other = {
    int(r.split()[1])
    for r in viz.read_text().splitlines()
    if r.startswith("GaiaDR3") and r.split()[1].isdigit()
}
if len(other) < 1000 or (other | {int(r[0]) for r in spins}).intersection(targets):
    raise ValueError("Recheck the source catalog and target matches")
if [r for r in spins if r[0] == "92"] != [["92", "15.936194", "116.2", "61.0"]]:
    raise ValueError("Review Undina spin data")
member = "shape_models_partial/model_92_1.tri"
with tarfile.open(mesh, "r:gz") as src:
    raw = src.extractfile(member).read()
lines = iter(raw.splitlines())
n, m = map(int, next(lines).split())
points = [tuple(map(float, next(lines).split())) for _ in range(n)]
faces = [tuple(int(i) - 1 for i in next(lines).split()) for _ in range(m)]
if any(len(f) != 3 or min(f) < 0 or max(f) >= n for f in faces):
    raise ValueError("Unexpected face indices")
vertices, data = packed(points, faces)
(ROOT / "dist/assets/rocks/survey-92.js").write_text(
    "// Ďurech & Hanuš (2026) · https://doi.org/10.5281/zenodo.22812438 · CC BY 4.0\n"
    f"// {member} · normalized to 16-bit · SHA256 {hashlib.sha256(raw).hexdigest()}\n"
    f'export default {{vertices:{vertices},data:"{data}"}};\n'
)

entries = (ROOT / "dist/belt-data.js").read_text().split("export default ")[1]
names = {r[0]: r[1] for r in json.loads(entries.strip()[:-1].replace(",\n]", "]"))}
colors = {}
for r in csv.DictReader(spectra.open()):
    num = int(r["number_mp"])
    if num not in names:
        continue
    if names[num].casefold() != r["denomination"].casefold() or num in colors:
        raise ValueError("Identity mismatch")
    if num == 39 and r["n_spectra"] == "0" and not r["reflectance_spectrum"]:
        continue

    def bands(field):
        return [float(v) for v in r[field].strip("()").split(",")][3:8]

    if bands("wavelength") != [480, 520, 560, 600, 690] or any(
        bands("reflectance_spectrum_flag")
    ):
        raise ValueError(f"Review quality for {num}")
    values = bands("reflectance_spectrum")
    if not all(math.isfinite(v) and v > 0 for v in values):
        raise ValueError("Invalid reflectance")
    colors[num] = [int(r["n_spectra"]), *[round(1000 * v) for v in values]]
if set(names) - set(colors) != {39}:
    raise ValueError("Incomplete spectral coverage")
# Laetitia has no DR4 spectrum. Interpolate between adjacent unflagged
# samples of its DR3 spectrum, never extrapolate or substitute a class mean.
query = "SELECT TOP 20 s.number_mp,r.* FROM gaiadr3.sso_source AS s JOIN gaiadr3.sso_reflectance_spectrum AS r ON s.source_id=r.source_id WHERE s.number_mp=39"
rows = list(csv.DictReader(download(cache, "dr3spec", TAP + quote(query)).open()))
if len(rows) != 16 or any(
    r["denomination"] != "laetitia" or r["number_mp"] != "39" for r in rows
):
    raise ValueError("Review Laetitia DR3 cross-match")
samples = sorted(
    (float(r["wavelength"]), float(r["reflectance_spectrum"]))
    for r in rows
    if r["reflectance_spectrum_flag"] == "0"
)


def interpolate(nm):
    for (x, a), (y, b) in zip(samples, samples[1:]):
        if x <= nm <= y and y - x == 44:
            return round(1000 * (a + (b - a) * (nm - x) / (y - x)))
    raise ValueError("Missing DR3 wavelength")


colors[39] = [
    int(rows[0]["num_of_spectra"]),
    *[interpolate(nm) for nm in [480, 520, 560, 600, 690]],
]
(ROOT / "dist/belt-spectra.js").write_text(
    "// Gaia DR4 (Laetitia DR3, interpolated) · ESA/Gaia/DPAC · scripts/belt-survey.py\n"
    "// Count and relative reflectance × 1000 at 480, 520, 560, 600 and 690 nm.\n"
    "export const spectra = {\n"
    + "".join(
        f'  {num}:{json.dumps(colors[num], separators=(",",":"))},\n'
        for num in sorted(names)
    )
    + "};\n"
)
print(len(colors), "spectra and", vertices, "vertices for Undina")

# One median per visit. A transit may include several CCD rows with the
# same G photometry. Preserve visit times and avoid overweighting those rows.
from collections import defaultdict
from statistics import median

visits = defaultdict(lambda: defaultdict(list))
for row in csv.DictReader(obs.open()):
    if row["g_mag_reduced"]:
        visits[int(row["number_mp"])][row["transit_id"]].append(
            (
                float(row["epoch"]),
                math.degrees(float(row["phase_angle"])),
                float(row["g_mag_reduced"]),
            )
        )
data = {}
for num in targets:
    values = sorted([list(map(median, zip(*rows))) for rows in visits[num].values()])
    data[num] = [[round(t, 4), round(phase, 3), round(g, 4)] for t, phase, g in values]
if sum(map(len, data.values())) != 487:
    raise ValueError("Gaia visit coverage changed")
(ROOT / "dist/belt-visits.js").write_text(
    "// ESA/Gaia/DPAC DR4 · visit epoch (JD TCB − 2455197.5), phase (degrees), reduced G (mag)\n"
    "export const visits = {\n"
    + "".join(
        f'  {num}:{json.dumps(data[num], separators=(",",":"))},\n' for num in targets
    )
    + "};\n"
)
