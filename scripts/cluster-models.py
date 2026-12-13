"""Build small, citeable scene samples from public member and photometry tables.

See data links and selection descriptions in dist/cluster-catalog.js. Arguments
are a directory of downloaded catalogs (filenames below) and optional output.
The Stetson catalog is not needed. M13 uses the matched STScI HACKS tables.
"""
import csv
import hashlib
import html
import json
import math
import random
import re
import sys
from pathlib import Path

raw = Path(sys.argv[1])
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[1] / 'dist/assets/clusters'
out.mkdir(parents=True, exist_ok=True)
rad = math.pi / 180


def tsv(name):
    lines = [s for s in (raw / name).read_text().splitlines() if s.strip() and not s.startswith('#')]
    return ({key: value.strip() for key, value in row.items()}
            for row in csv.DictReader([lines[0], *lines[3:]], delimiter='\t'))


def number(value, default=None):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def coordinates(ra, dec, ref_ra, ref_dec, distance, center_distance):
    a, d, d0 = (ra - ref_ra) * rad, dec * rad, ref_dec * rad
    east = math.cos(d) * math.sin(a)
    north = math.cos(d0) * math.sin(d) - math.sin(d0) * math.cos(d) * math.cos(a)
    radial = math.sin(d0) * math.sin(d) + math.cos(d0) * math.cos(d) * math.cos(a)
    return -distance * east, distance * north, center_distance - distance * radial


class Scene:
    def __init__(self, id, center, distance):
        self.id, self.center, self.distance = id, center, distance
        self.rows = []

    def append(self, id, name, ra, dec, distance, magnitude, color, note, band, depth=None, detail=None):
        x, y, z = coordinates(ra, dec, *self.center, distance or self.distance, self.distance)
        self.rows.append([str(id), name, round(x, 4), round(y, 4),
                          round(z if depth is None else depth, 4),
                          round(magnitude, 2), round(color, 2) if color is not None else None,
                          round(ra, 6), round(dec, 6), round(distance, 2) if distance is not None else None,
                          note, band, detail])

    def write(self, reference):
        assert len(self.rows) == len({s[0] for s in self.rows}) >= 60
        self.rows.sort(key=lambda s: (s[1] is None, s[5]))
        lengths = sorted(math.hypot(*s[2:5]) for s in self.rows)
        radius = round(lengths[int(len(lengths) * .98)], 3)
        packed = '// ' + reference + '\n// See dist/cluster-catalog.js for selection, credits and depth assumptions.\n'
        packed += 'export const radius = ' + str(radius) + ';\nexport const members = [\n'
        packed += ''.join('  '+json.dumps(row, ensure_ascii=False, separators=(',', ':'))+',\n' for row in self.rows)
        (out / (self.id + '.js')).write_text(packed + '];\n')
        print(self.id, len(self.rows), radius, [(r[1], r[9]) for r in self.rows if r[1]][:10])


with (raw / 'stars.csv').open() as f:
    bright = {row['hr']: row for row in csv.DictReader(f)}
with (raw / 'brightnames.csv').open() as f:
    star_names = {row['hr']: row['name'] for row in csv.DictReader(f)}


def named_stars(scene, names):
    for hr, label, color in names:
        hr = str(hr)
        s = bright[hr]
        ra, dec, mag = float(s['right_ascension']) * 15, float(s['declination']), float(s['magnitude'])
        nearest = min(scene.rows, key=lambda r: math.hypot((ra-r[7])*math.cos(dec*rad), dec-r[8]))
        if math.hypot((ra-nearest[7])*math.cos(dec*rad), dec-nearest[8]) * 3600 < 8 and abs(mag-nearest[5]) < 1.5:
            nearest[1] = label or star_names[hr]
            continue
        scene.append('HR ' + hr, label or star_names[hr], ra, dec, scene.distance, mag, color,
                     'Cluster mean used for depth', 'V', detail='Bright Star Catalogue · separate from the Gaia sample')


pleiades = Scene('pleiades', (56.75, 24.1167), 135)
with (raw / 'pleiades-api.csv').open() as f:
    for s in csv.DictReader(f):
        ra, dec, distance, mag = [number(s[k]) for k in ('ra', 'dec', 'Dist_cor', 'Gmag')]
        if None in (ra, dec, distance, mag) or distance <= 0 or mag <= 0:
            continue
        x, y, z = coordinates(ra, dec, *pleiades.center, distance, pleiades.distance)
        if math.hypot(x, y, z) > 17:
            continue
        bp, rp = number(s['BP']), number(s['RP'])
        color = bp-rp if bp and rp and bp > 0 and rp > 0 else None
        pleiades.append('Gaia EDR3 ' + s['Gaia_ID'], None, ra, dec, distance, mag, color,
                        'Published Bayesian distance estimate', 'G')
named_stars(pleiades, [(hr, None, -.12) for hr in (1140,1142,1145,1149,1151,1156,1165,1178,1180)])
pleiades.write('Li et al., Zenodo 6336049 (CC BY 4.0), core and nearby candidates within 17 pc.')

hyades = Scene('hyades', (66.75, 15.87), 47.03)
for s in tsv('hyades.tsv'):
    if float(s['Dist']) > 15 or float(s['c']) > 14.16 or float(s['Plx']) <= 0:
        continue
    distance = math.hypot(*[float(s[k]) for k in ('bx', 'by', 'bz')])
    hyades.append('Gaia DR2 ' + s['ID'], None, float(s['_RA.icrs']), float(s['_DE.icrs']), distance,
                  float(s['Gmag']), None, 'Distance from published Gaia-based Cartesian coordinates', 'G')
named_stars(hyades, [(1346, None, .95),(1373,None,.95),(1409,None,1.0),
                     (1411,'Theta¹ Tauri',.96),(1412,None,.18)])
hyades.write('Lodieu et al. (2019), CDS J/A+A/623/A35 tablec1, Dist ≤15 pc and c ≤14.16.')

def deterministic_depth(id, x, y, core, cap):
    # Conditional Plummer-like density along the observed line of sight;
    # this is a visualization prior, rather than observed distances.
    rng = random.Random('atlas:' + id)
    for _ in range(200):
        value = rng.uniform(-4, 4)
        if rng.random() <= (1 + value * value) ** -2.5:
            return min(cap, max(-cap, value * math.hypot(core, x, y)))
    return 0


def text_rows(pattern):
    path, = (raw / 'NGC6205').glob(pattern)
    with path.open() as f:
        for line in f:
            if line.strip() and not line.startswith('#'):
                yield line.split()


m13 = Scene('m13', (250.4215, 36.4603), 7600)
photometry = [{s[-1]: float(s[0]) for s in text_rows(f'*{band}*txt') if 0 < float(s[0]) < 28}
              for band in ('f606w', 'f814w')]
candidates = []
for s in text_rows('*pm-catalog.txt'):
    ra, dec = map(float, s[:2])
    pmra, era, pmde, ede = map(float, s[4:8])
    label = s[-1]
    if (max(era, ede) > .3 or min(era, ede) <= 0 or math.hypot(pmra, pmde) > .75
            or label not in photometry[0] or label not in photometry[1]):
        continue
    x, y, _ = coordinates(ra, dec, *m13.center, m13.distance, m13.distance)
    if math.hypot(x, y) > 7.8:
        continue
    v, i = [band[label] for band in photometry]
    if abs(v-i) < 2.4:
        candidates.append((label, ra, dec, v, v-i, x, y, pmra, pmde))
candidates.sort(key=lambda row: row[3])
points = candidates[:360] + sorted(candidates[360:], key=lambda row: hashlib.sha256(row[0].encode()).digest())[:1840]
for label, ra, dec, v, color, x, y, pmra, pmde in points:
    m13.append('HACKS ' + label, None, ra, dec, None, v, color, 'Line-of-sight depth modelled', 'F606W',
               deterministic_depth('m13:' + label, x, y, 2.7, 10),
               f'Relative proper motion {pmra:+.2f}, {pmde:+.2f} mas/yr')
m13.write('Libralato et al. HACKS NGC6205, DOI 10.17909/jpfd-2m08. Bright plus reproducible faint sample.')

def sexagesimal(s, scale):
    a,b,c = map(float,s.split())
    return math.copysign((abs(a)+b/60+c/3600)*scale, a)


def census():
    text = (raw / 'r136-2016.html').read_text()
    for table in re.findall(r'<table id="S2\.T[23]\.2"[^>]*>(.*?)</table>', text, re.S):
        for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', table, re.S):
            parts = [' '.join(html.unescape(re.sub('<[^>]+>','',v)).split()) for v in re.findall(r'<td\b[^>]*>(.*?)</td>',row,re.S)]
            if len(parts) == 12 and parts[1].isdigit():
                yield parts[1], (parts[0], parts[2])


r136 = Scene('r136', (84.67665, -69.10080), 49600)
spectra = dict(census())
assert spectra['3'] == ('a1', 'WN5h')
for s in tsv('r136-hunter.tsv'):
    label = s['Star']
    if not s['RAJ2000'] or not s['DEJ2000'] or not s['Vmag']:
        continue
    ra, dec = sexagesimal(s['RAJ2000'],15), sexagesimal(s['DEJ2000'],1)
    x, y, _ = coordinates(ra, dec, *r136.center, r136.distance, r136.distance)
    if math.hypot(x, y) > 2.41:
        continue
    wb, spectrum = spectra.get(label, ('',''))
    name = 'R136' + wb if wb and wb[0] in ('a','b','c') else None
    r136.append('HSH95 ' + label, name, ra, dec, None, float(s['Vmag']), number(s['V-I']),
                'Line-of-sight depth modelled', 'F555W',
                deterministic_depth('r136:' + label, x, y, .32, 2.1),
                'Published spectral type ' + spectrum if spectrum else None)
r136.write('Hunter et al. CDS J/ApJ/448/179, inner 10 arcsec; Crowther et al. (2016) tables 2–3.')
