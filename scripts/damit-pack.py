"""Pack reviewed DAMIT shape files from a local cache for Orbital Atlas.

For the 87-object follow-up, run scripts/asteroid_audit.py first, then
python3 scripts/damit-pack.py /path/to/cache --audit
This updates only selected rows, preserving all other archive meshes.

python3 scripts/damit-pack.py /path/to/cache
matches.json contains [asteroid number, model ID, shape URL path, [[reference
ID, short citation], ...], spin parameters]. Consult the cited model page
before replacing a match. The source shape files use the "{number}-{ID}.txt"
names. DAMIT shapes are licensed CC BY 4.0. No network access is required here.
"""
import base64
from collections import Counter, defaultdict
import csv
import hashlib
import json
import math
from pathlib import Path
import struct
import sys


def read_shape(raw):
    lines = iter(row.split() for row in raw.splitlines() if row.strip())
    n, m = map(int, next(lines))
    if not (4 <= n <= 65535 and 4 <= m <= 131066):
        raise ValueError("shape exceeds the mesh budget")
    points = [tuple(map(float, next(lines))) for _ in range(n)]
    faces = [tuple(int(x) - 1 for x in next(lines)) for _ in range(m)]
    if any(len(p) != 3 or not all(map(math.isfinite, p)) for p in points):
        raise ValueError("invalid vertex")
    if any(len(f) != 3 or not all(0 <= x < n for x in f) for f in faces):
        raise ValueError("invalid triangle")
    if next(lines, None):
        raise ValueError("unexpected trailing data")
    return points, faces


def packed(points, faces):
    radius = max(math.hypot(*p) for p in points)
    scale = 32767 / radius
    # Some source coordinates repeat or round onto the same point. Weld
    # only exact quantized matches and discard triangles of zero extent.
    unique = {}
    index = []
    for vertex in points:
        xyz = tuple(round(x*scale) for x in vertex)
        index.append(unique.setdefault(xyz, len(unique)))
    triangles = []
    directed = Counter()
    for face in faces:
        a, b, c = (index[i] for i in face)
        if len({a,b,c}) < 3:
            continue
        directed.update([(a,b), (b,c), (c,a)])
        triangles.append((a,b,c))
    if len(triangles) != 2*len(unique)-4 or any(
            count != 1 or directed[b,a] != 1 for (a,b),count in directed.items()):
        raise ValueError("open or non-manifold shape after conversion")
    positions = struct.pack("<" + "h" * (3 * len(unique)), *(v for p in unique for v in p))
    indices = struct.pack("<" + "H" * (3 * len(triangles)), *(i for f in triangles for i in f))
    return len(unique), base64.b64encode(positions + indices).decode("ascii")


def audited(cache, root):
    # Inspect all alternate geometries before selection. Do not let catalog
    # ordering silently turn a mirror solution into a unique pole claim.
    candidates = defaultdict(list)
    report = []
    with (root/"research/asteroid-audit.csv").open() as f:
        audit = {int(r["number"]): r for r in csv.DictReader(f)}
    for rec in json.loads((cache/"matches-audit.json").read_text()):
        n, mid = rec["number"], rec["model"]
        row = audit[n]
        if str(mid) not in row["damit_candidates"].split():
            raise ValueError(f"unexpected {n} / {mid}")
        raw = (cache/f"{n}-{mid}.txt").read_bytes()
        if hashlib.sha256(raw).hexdigest() != rec["sha256"]:
            raise ValueError(f"file changed after audit: {n}, {mid}")
        points, faces = read_shape(raw)
        count, _ = packed(points, faces)
        rec.update(count=count, original=len(points))
        candidates[n].append(rec)
    matches = []
    for n, row in audit.items():
        group = candidates[n]
        if row["damit_candidates"] == "none":
            continue
        if sorted(int(x) for x in row["damit_candidates"].split()) != sorted(r["model"] for r in group):
            raise ValueError(f"incomplete alternatives for {n}")
        # Choose the solution with the closest catalog period. Prefer the
        # Galileo-compatible 20-degree ecliptic pole for Gaspra in a tie.
        period = float(row["jpl_period_h"])
        best = min(group, key=lambda r: (abs(r["hours"]-period),
                   abs(r["pole"][0]-20) if n==951 else 0, r["model"]))
        refs = [[153, "Hanuš et al. (2013)"]] if n==951 else []
        alt = [r["model"] for r in group if r is not best]
        matches.append([n,best["model"],best["path"],refs,{"Period":best["hours"]},alt])
        for rec in group:
            report.append([n, row["name"], rec["model"], "selected" if rec is best else "alternative",
                           rec["hours"], *rec["pole"], rec["original"], rec["count"],
                           "https://damit.cuni.cz"+rec["path"], rec["sha256"]])
    with (root/"research/damit-solutions.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["number","name","model","decision","period_h","lambda_deg","beta_deg",
                         "source_vertices","packed_vertices","source","sha256"])
        writer.writerows(report)
    return matches


root = Path(__file__).resolve().parents[1]
cache = Path(sys.argv[1])
out = root / "dist/assets/rocks"
index = root / "dist/damit-catalog.js"
catalog = {}
for line in index.read_text().splitlines():
    if line.startswith("  "):
        number, entry = line.strip().rstrip(",").split(":",1)
        catalog[int(number)] = json.loads(entry)
matches = audited(cache,root) if "--audit" in sys.argv else json.loads((cache/"matches.json").read_text())
for num, mid, source, refs, spin, *other in matches:
    raw = (cache/f"{num}-{mid}.txt").read_bytes()
    points, faces = read_shape(raw)
    count, data = packed(points,faces)
    source_url = "https://damit.cuni.cz" + source
    citation = f"https://damit.cuni.cz/projects/damit/asteroid_models/view/{mid}"
    out.joinpath(f"damit-{num}.js").write_text(
        f"// DAMIT · {citation} · CC BY 4.0\n"
        f"// Source: {source_url} ({hashlib.sha256(raw).hexdigest()})\n"
        f"// 16-bit coordinates. {len(points)-count} coincident vertices merged.\n"
        f'export default {{vertices:{count},data:"{data}"}};\n'
    )
    catalog[num] = [mid, float(spin.get("Period", 0)), refs, *[x for x in other if x]]
index.write_text(
    "// DAMIT · CC BY 4.0 · Generated by scripts/damit-pack.py\n"
    "// Asteroid number: [DAMIT model ID, rotation period in hours, references, optional alternate IDs].\n"
    "export const damitCatalog = {\n" +
    "".join(f"  {num}: {json.dumps(row, ensure_ascii=False, separators=(',', ':'))},\n"
            for num, row in sorted(catalog.items())) +
    "};\n"
)
print(f"Packed {len(matches)} models, {len(catalog)} in catalog")
