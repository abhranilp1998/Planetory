"""Pack high-confidence spectroscopic sources inside the atlas image footprints.

python3 scripts/redshifts.py /path/to/cache
Inputs: CANUCS redshift_catalog.txt, JADES GOODS-S v1.2 in jades.fits,
and JADES DeepHST v1.0 in hudf.fits. Source URLs are listed in the atlas.
"""
import json
import math
from pathlib import Path
import re
import shlex
import struct
import sys


def first_fits_table(path, fields):
    # These data products use an empty primary HDU and a fixed-width
    # observation table as the first extension.
    data = path.read_bytes()
    if data[2880:2890] != b'XTENSION= ':
        raise ValueError(f"Unexpected FITS format: {path}")
    header, start = {}, 2880
    while True:
        card = data[start:start + 80].decode("ascii")
        start += 80
        key = card[:8].strip()
        if key == "END":
            break
        if card[8:10] == "= ":
            header[key] = card[10:].split("/")[0].strip().strip("'").strip()
    if header["XTENSION"] != "BINTABLE":
        raise ValueError("Expected a FITS binary table")
    start = (start + 2879) // 2880 * 2880
    rows, width = int(header["NAXIS2"]), int(header["NAXIS1"])
    formats = {"A": "s", "B": "B", "I": "h", "J": "i", "K": "q",
               "E": "f", "D": "d", "L": "c"}
    offset, selected = 0, {}
    for k in range(1, int(header["TFIELDS"]) + 1):
        repeat, tag = re.fullmatch(r"(\d*)([ABIJKEDL])", header[f"TFORM{k}"]).groups()
        fmt = struct.Struct(">" + repeat + formats[tag])
        name = header[f"TTYPE{k}"].lower()
        if name in fields:
            selected[name] = fmt, offset
        offset += fmt.size
    if offset != width or set(fields) != selected.keys():
        raise ValueError("FITS observation table schema changed")
    for row in range(rows):
        at = start + row * width
        values = [selected[f][0].unpack_from(data, at + selected[f][1])[0]
                  for f in fields]
        yield [v.decode("ascii").strip(" \x00") if isinstance(v, bytes) else v
               for v in values]


def jades(path):
    seen = {}
    for source, ra, dec, z, flag in first_fits_table(
            path, ("nirspec_id", "ra_targ", "dec_targ", "z_spec", "z_spec_flag")):
        if flag not in {"A", "B"} or not (0 < z < 20):
            continue
        if source not in seen or flag < seen[source][-1]:
            seen[source] = ra, dec, z, flag
    return [(source, *row[:3]) for source, row in seen.items()]


def smacs(path):
    rows = path.read_text().splitlines()
    names = rows[2].split()
    for line in rows[3:]:
        source = dict(zip(names, shlex.split(line)))
        # For overlapping surveys the paper adopts the slit spectra. Grism
        # rows with the secondary component flag are separate catalog data.
        z = source["Z_SPEC"] or source["Z_GRISM"]
        if z and 0 < float(z) < 20:
            yield source["ID"], float(source["RA"]), float(source["DEC"]), float(z)


def coordinates(ref, source):
    ra, dec, width, height, left = ref
    a, b = math.radians(ra), math.radians(dec)
    angle = math.radians(left)
    for name, r, d, z in source:
        u, v = math.radians(r) - a, math.radians(d)
        norm = math.sin(b)*math.sin(v) + math.cos(b)*math.cos(v)*math.cos(u)
        east = math.cos(v)*math.sin(u)/norm
        north = (math.cos(b)*math.sin(v)-math.sin(b)*math.cos(v)*math.cos(u))/norm
        x = math.degrees(-east*math.cos(angle)-north*math.sin(angle))*60
        y = math.degrees(-east*math.sin(angle)+north*math.cos(angle))*60
        if abs(x) <= width/2 and abs(y) <= height/2:
            yield [str(name), round(r, 6), round(d, 6), round(z, 5),
                   round(x/width, 6), round(y/width, 6)]


cache = Path(sys.argv[1])
# ESA/Webb and ESA/Hubble reference frame, north encoded to the left of up.
fields = {
    "jades": ((15*(3+32/60+39.55/3600), -(27+47/60+6.40/3600), 6.04, 4.24, 61),
              jades(cache/"jades.fits")),
    "hudf": ((15*(3+32/60+38.92/3600), -(27+47/60+29.37/3600), 3.10, 3.10, 46.5),
             jades(cache/"hudf.fits")),
    "smacs-0723": ((15*(7+23/60+8.56/3600), -(73+26/60+59.18/3600), 2.27, 2.31, 35),
                  smacs(cache/"redshift_catalog.txt")),
}
out = Path(__file__).resolve().parents[1]/"dist/redshift-data.js"
with out.open("w") as handle:
    handle.write("// CANUCS (Noirot et al.) and JADES (Bunker et al.; Curtis-Lake et al.)\n"
                 "// Image coordinates use the ESA/WCS metadata. See scripts/redshifts.py.\n"
                 "// ID, RA and Dec in degrees, spectroscopic redshift, frame x and y.\n"
                 "export default {\n")
    for key, (reference, source) in fields.items():
        rows = sorted(coordinates(reference, source), key=lambda v: v[3])
        assert rows and len({r[0] for r in rows}) == len(rows), key
        print(key, len(rows), rows[0][3], rows[-1][3])
        handle.write(f'  "{key}": [\n')
        for row in rows:
            handle.write("    " + json.dumps(row, separators=(',', ':')) + ",\n")
        handle.write("  ],\n")
    handle.write("};\n")
