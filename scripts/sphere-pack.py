"""Pack reviewed OBJ files from https://observations.lam.fr/astero/3Dshape/."""
import csv
import hashlib
from pathlib import Path
import sys

from shape_pack import packed

archive = 'https://observations.lam.fr/astero/3Dshape/'
targets = ['128_Nemesis_mpcd', '145_Adeona_adam', '324_Bamberga_mpcd']
root = Path(__file__).resolve().parents[1]
rows = []
for stem in targets:
    number, name, method = stem.split('_')
    raw = (Path(sys.argv[1]) / (stem+'.obj')).read_bytes()
    points, faces = [], []
    for line in raw.decode('ascii').splitlines():
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        tag, a, b, c = line.split()
        if tag == 'v':
            points.append(tuple(map(float, [a,b,c])))
        elif tag == 'f':
            faces.append(tuple(int(idx)-1 for idx in (a,b,c)))
        else:
            raise ValueError(tag)
    if not 4 <= len(points) <= 65535 or any(
            min(f) < 0 or max(f) >= len(points) for f in faces):
        raise ValueError('invalid mesh')
    count, data = packed(points, faces)
    url = archive+stem+'.obj'
    sha = hashlib.sha256(raw).hexdigest()
    rows.append([number,name,method.upper(),count,len(faces),url,sha])
    (root / 'dist/assets/rocks' / f'sphere-{number}.js').write_text(
        '// ESO 199.C-0074 · Vernazza et al. 2021 · doi:10.1051/0004-6361/202141781\n'
        f'// {url} · SHA256 {sha} · normalized, 16-bit coordinates\n'
        f'export default {{vertices:{count},data:"{data}"}};\n')
with (root / 'research/sphere-models.csv').open('w',newline='') as f:
    writer = csv.writer(f,lineterminator='\n')
    writer.writerow(['number','name','method','vertices','triangles','source','sha256'])
    writer.writerows(rows)
