"""Rebuild the lazily imported asteroid and Martian moon surfaces.

python3 scripts/rocks-pack.py /path/to/local/source/cache
Download only missing source files. No third-party packages are required.

Sources are public scientific shape products, in model-fixed coordinates.
For the Mars moons use Ernst et al., 2023, Earth, Planets and Space 75
https://doi.org/10.1186/s40623-023-01814-7, SBMT Deimos v2, Phobos v4.
Other files are distributed by NASA PDS Small Bodies Node, PSI.
The model creation process reduces spatial resolution for the web.
"""
import base64
from hashlib import sha256
import io
import math
from pathlib import Path
import struct
import sys
from urllib.request import urlopen
from zipfile import ZipFile

PDS = "https://sbn.psi.edu/pds/shape-models/files/"
APL = "https://sbmt.jhuapl.edu/shared-files/files/"
SOURCES = {
    "phobos": APL + "phobos_g_296m_spc_obj_0000n00000_v004.obj.zip",
    "deimos": APL + "deimos_g_167m_spc_obj_0000n00000_v002.obj.zip",
    "eros": PDS + "eros/ver64q.tab.obj",
    "vesta": PDS + "vesta/Vesta-256V.obj",
    "bennu": PDS + "bennu/orex/bennu.orex.obj",
    "ceres": PDS + "ceres/CERES_SPC181019_0128.ICQ.obj",
    "lutetia": PDS + "lutetia/lutetia_003k_cart.obj",
}
OUT = Path(__file__).resolve().parents[1] / "dist/assets/rocks"
# Pin the reviewed data products (including matching facet order of albedo
# and shape tables). An updated upstream product requires a fresh review.
HASHES = {
    "ver64q.tab.obj": "20198c630915d1142d8fa52778f485a55a32cfa5f8fd5339c868ec41149bd1cc",
    "Vesta-256V.obj": "4b7cbdc7c7291fffcd1f3373914a6f0ad9234abf3a7260bdd9a3b5655e0d0774",
    "bennu.orex.obj": "1dc0030bf9906a411a325b80ab1b45bd410b728461591d64de54364190083863",
    "CERES_SPC181019_0128.ICQ.obj": "a556aea90d6d9876db02423618f00491a3e9b25e5a6a47c20bcf2b4e638c388d",
    "lutetia_003k_cart.obj": "1a85a2a6f9f5dd259705f617636622ec04fb5f86dfe22cd0e53ba88f48d2a1e4",
    "phobos_g_296m_spc_obj_0000n00000_v004.csv.zip": "6a9562132d23d0230a1bd05bcaf24c8bd5229d2f0e6d3f4ea80c69955d4fd3f0",
    "phobos_g_296m_spc_obj_0000n00000_v004.obj.zip": "c74212d6a9952d7cad9068d1f5bd3c4a90b664474767bb7e71e038a182fee055",
    "deimos_g_167m_spc_obj_0000n00000_v002.csv.zip": "dded228600858308e22a2e7be73c74a9e8bcadf89a46a41c0856e583e917a6cf",
    "deimos_g_167m_spc_obj_0000n00000_v002.obj.zip": "b65b6923cefa0d97f34c55ae5e63e25df3421edd1165c658850152903e44595b",
}


def source(url, cache):
    path = cache / url.split("/")[-1]
    if not path.exists():
        with urlopen(url, timeout=120) as response:
            path.write_bytes(response.read())
    if sha256(path.read_bytes()).hexdigest() != HASHES[path.name]:
        raise ValueError(f"Source hash changed: {url}")
    if path.suffix == ".zip":
        with ZipFile(path) as z:
            data = z.read(path.stem)
    else:
        data = path.read_bytes()
    return io.StringIO(data.decode("utf8"))


def sample(points, faces, levels, n):
    # Cast rays from the model origin to the six faces of a cube.
    # The outermost hit wins. Duplicate edges share a single sample.
    # This is for presentation and cannot preserve caves or undercuts.
    m = n // 2
    radius = max(math.hypot(*p) for p in points)
    hits = {}
    for fi, face in enumerate(faces):
        tri = [points[i] for i in face]
        mid = [sum(a) for a in zip(*tri)]
        for axis in range(3):
            u, v = (axis + 1) % 3, (axis + 2) % 3
            sign = 1 if mid[axis] >= 0 else -1
            if not all(t[axis] * sign > 0 for t in tri):
                continue
            (x0, y0, h0), (x1, y1, h1), (x2, y2, h2) = [
                (m*t[u]/abs(t[axis]), m*t[v]/abs(t[axis]), 1/abs(t[axis]))
                for t in tri]
            left = max(-m, math.ceil(min(x0, x1, x2) - 1.e-6))
            right = min(m, math.floor(max(x0, x1, x2) + 1.e-6))
            if left > right:
                continue
            bottom = max(-m, math.ceil(min(y0, y1, y2) - 1.e-6))
            top = min(m, math.floor(max(y0, y1, y2) + 1.e-6))
            den = (x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
            if not den:
                continue
            for x in range(left, right+1):
                for y in range(bottom, top+1):
                    a = ((x-x0)*(y2-y0)-(y-y0)*(x2-x0))/den
                    b = ((y-y0)*(x1-x0)-(x-x0)*(y1-y0))/den
                    if min(a, b, 1-a-b) < -1.e-6:
                        continue
                    xyz = [0, 0, 0]
                    xyz[axis], xyz[u], xyz[v] = m*sign, x, y
                    key = tuple(xyz)
                    height = 1 / (h0*(1-a-b) + h1*a + h2*b) / radius
                    if key not in hits or height > hits[key][0]:
                        hits[key] = (height, levels[fi] if levels else 0)
    expected = 6*n*n + 2
    assert len(hits) >= expected - 3, (len(hits), expected)
    output = bytearray()
    for axis in range(3):
        for sign in [-1, 1]:
            for y in range(-m, m+1):
                for x in range(-m, m+1):
                    xyz = [0, 0, 0]
                    xyz[axis] = sign*m
                    xyz[(axis+1) % 3] = x
                    xyz[(axis+2) % 3] = y
                    sample = hits.get(tuple(xyz))
                    if sample is None:
                        # A few original plate edges may have rounding gaps.
                        near = [value for key, value in hits.items()
                                if math.dist(key, xyz) <= 1.01]
                        sample = [sum(t)/len(t) for t in zip(*near)]
                    r, albedo = sample
                    output.extend(struct.pack("<H", round(65535*r)))
                    if levels:
                        output.append(round(min(255, max(0, albedo))))
    return base64.b64encode(output).decode()


def pack(cache, name, url):
    points, faces, levels = [], [], []
    for line in source(url, cache):
        row = line.split()
        if row and row[0] == "v":
            points.append(tuple(float(t) for t in row[1:4]))
        if row and row[0] == "f":
            faces.append(tuple(int(t)-1 for t in row[1:4]))
    assert points and faces
    if url.startswith(APL):
        rows = source(url.replace(".obj.", ".csv."), cache)
        assert next(rows).strip().endswith("Albedo")
        next(rows)
        data = [float(row.strip().split(",")[-1]) for row in rows if row.strip()]
        assert len(data) == len(faces)
        good = sorted(t for t in data if t > 0 and math.isfinite(t))
        median = good[len(good)//2]
        levels = [128*t/median if t > 0 and math.isfinite(t) else 128 for t in data]
    n = 64
    packed = sample(points, faces, levels, n)
    print(name, len(points), "vertices", len(faces), "plates", len(packed), "bytes")
    credits = (f"// Ernst et al., 2023. Relative albedo from {url.replace('.obj.', '.csv.')}\n"
               if levels else "// NASA PDS Small Bodies Node (PSI)\n")
    (OUT / (name + ".js")).write_text(
        "// Orbital Atlas, derived using scripts/rocks-pack.py\n"
        f"// {url}\n"
        f"{credits}"
        f'export default {{n:{n},stride:{3 if levels else 2},data:"{packed}"}};\n')


if __name__ == "__main__":
    folder = Path(sys.argv[1]).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for body in sys.argv[2:] or SOURCES:
        pack(folder, body, SOURCES[body])
