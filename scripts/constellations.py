"""Pack J2000 boundaries and IAU chart figures from the Skymap CSV release.

Pass a directory containing boundaries.csv, names.csv, lines.csv (or
outlines.csv) and stars.csv from e561d6c995c78273c3cdb3712303fc053bcbc81a
of https://github.com/rhannequin/skymap/tree/main/data.
"""
import csv
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

folder = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'dist' / 'constellation-data.js'


def rows(name):
    with (folder / name).open(newline='') as file:
        return list(csv.DictReader(file))


def vector(ra, dec):
    a, d = math.radians(ra), math.radians(dec)
    return math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d)


def midpoint(points):
    x, y, z = [sum(axis) for axis in zip(*(vector(*p) for p in points))]
    return [round(math.degrees(math.atan2(y, x)) % 360, 4),
            round(math.degrees(math.atan2(z, math.hypot(x, y))), 4)]


weights = {'thin': 0, 'normal': 1, 'bold': 2}
stars = {r['hr']: (float(r['right_ascension']) * 15, float(r['declination']))
         for r in rows('stars.csv')}
names = {r['constellation']: r['name'] for r in rows('names.csv')}
endpoints = defaultdict(list)
lines = []
for row in rows('lines.csv' if (folder / 'lines.csv').exists() else 'outlines.csv'):
    code = row['constellation']
    line = [midpoint([stars[hr] for hr in row[key].split()]) for key in ('from_hr', 'to_hr')]
    lines.append([code, weights[row['weight']], *line[0], *line[1]])
    endpoints[code].extend(line)

borders = {}
border_points = defaultdict(list)
for row in rows('boundaries.csv'):
    codes = row['constellations'].split()
    p = [round(float(row['right_ascension']) * 15, 4), round(float(row['declination']), 4)]
    borders.setdefault(row['border'], []).extend(p)
    for code in codes:
        border_points[code].append(p)

assert len(names) == 88
assert len(endpoints) == 86
assert all(c in border_points for c in names)
labels = [[code, name, *midpoint(endpoints.get(code) or border_points[code])]
          for code, name in names.items() if code != 'Ser']
# Serpens has two disjoint areas on opposite sides of Ophiuchus.
for name, side in [('Serpens Caput', True), ('Serpens Cauda', False)]:
    labels.append(['Ser', name, *midpoint([p for p in endpoints['Ser'] if (p[0] < 255) == side])])
out = [
    '// Derived from the Skymap transcription, commit e561d6c995c78273c3cdb3712303fc053bcbc81a.',
    '// Figures: IAU OAE / Sky & Telescope (Sinnott and Fienberg), Alan MacRobert patterns.',
    '// Figure transcription CC BY 4.0. https://www.iau.org/IAU/IAU/Astronomy-FAQs/Constellations.aspx',
    '// Boundaries: Delporte; Davenhall & Leggett (CDS VI/49), Bill Gray, precessed to J2000 by Skymap.',
    '// RA and declination are degrees. Each shared boundary is listed once.',
]
for key, values in [('borders', list(borders.values())), ('figures', lines), ('labels', labels)]:
    out.append(f'export const {key} = [')
    out.extend('  ' + json.dumps(row, ensure_ascii=False, separators=(',', ':')) + ',' for row in values)
    out.append('];')
output.write_text('\n'.join(out) + '\n')
