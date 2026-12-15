"""Shared, closed triangular surface conversion for DAMIT and VLT."""
import base64
from collections import Counter
import math
import struct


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
