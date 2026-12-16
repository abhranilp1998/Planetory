"""Compare HYG v4.0 chart fields to the ESA 1997 Hipparcos catalog."""
import argparse
import csv
import json
import math
from pathlib import Path
import subprocess
from urllib.parse import urlencode

parser = argparse.ArgumentParser()
parser.add_argument('snapshot', type=Path)
parser.add_argument('--download', action='store_true')
args = parser.parse_args()
chart = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    'import chart from "./dist/bright-stars.js"; console.log(JSON.stringify(chart))'
]))
targets = {row[1]: row for row in chart}
assert len(targets) == len(chart)
query = ("SELECT hip,vmag,b_v,sptype,r_sptype,ncomp,multflag,qual,plx,e_plx,ra,de,pmra,pmde FROM public.hipparcos WHERE hip IN (" +
         ','.join(str(hip) for hip in targets) + ") ORDER BY hip")
url = 'https://gea.esac.esa.int/tap-server/tap/sync?' + urlencode(dict(
    REQUEST='doQuery', LANG='ADQL', FORMAT='csv', QUERY=query))
if args.download:
    subprocess.run(['curl', '--fail', '--silent', '--show-error', '--location',
                    '--max-time', '90', url, '-o', str(args.snapshot)], check=True)
with args.snapshot.open() as stream:
    rows = list(csv.DictReader(stream))
assert len(rows) == len(chart) and set(int(r['hip']) for r in rows) == set(targets)
out, flags, large = [], {}, []
for row in rows:
    hip = int(row['hip'])
    name, _, _, spectrum, _, mag, bv, ra, dec = targets[hip]
    assert [mag, bv, spectrum] == [float(row['vmag']), float(row['b_v']), row['sptype']], name
    # First-order propagation of the ICRS tangent-plane coordinates. pmra
    # includes cos(delta). No binary acceleration, perspective or parallax.
    x = (ra * 15 - float(row['ra'])) * 3600 * math.cos(math.radians(float(row['de'])))
    y = (dec - float(row['de'])) * 3600
    offset = math.hypot(x - float(row['pmra'])*0.00875, y - float(row['pmde'])*0.00875)
    n, flag = int(row['ncomp']), row['multflag']
    if flag:
        flags[hip] = str(n) + flag + row["qual"]
    if offset > 4:
        large.append(hip)
    out.append([hip, name, mag, bv, spectrum, n, flag, row["qual"], round(offset, 2)])
with Path('research/audit/hipparcos.csv').open('w') as stream:
    writer = csv.writer(stream, lineterminator='\n')
    writer.writerow(['HIP', 'name', 'Vmag', 'B-V', 'archive_spectrum', 'H58', 'H59', 'H61',
                     'linear_J2000_offset_arcsec'])
    writer.writerows(out)
with Path('dist/hipparcos-flags.js').open('w') as stream:
    stream.write('// ESA Hipparcos Catalogue (1997), H58 followed by H59 and H61 when present. Nonblank H59 only.\n')
    stream.write('// Extracted by scripts/hipparcos-review.py from Gaia Archive public.hipparcos.\n')
    stream.write('export const hipparcos = {\n')
    for hip, value in flags.items():
        stream.write(f'  {hip}: "{value}",\n')
    stream.write('};\n')
print(len(out), 'matches,', len(flags), 'nonblank flags, position checks above 4 arcsec:', large)
