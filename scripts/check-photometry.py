"""Experimental geometric check of Gaia lightcurves, not a catalog inversion.

Run after belt-survey.py with the same cache. Requires numpy and scipy.
No fitted shape is published by this script. Review the validation table.
"""

from pathlib import Path
import csv
import sys
import numpy as np
from scipy.optimize import least_squares
from collections import defaultdict

measure = defaultdict(lambda: defaultdict(list))
root = Path(__file__).resolve().parents[1]
for r in csv.DictReader((Path(sys.argv[1]) / "gobs").open()):
    if not r["g_mag_reduced"]:
        continue
    measure[int(r["number_mp"])][r["transit_id"]].append(
        [
            float(r[k])
            for k in (
                "epoch",
                "ra",
                "dec",
                "g_mag",
                "g_mag_reduced",
                "phase_angle",
                "x_gaia",
                "y_gaia",
                "z_gaia",
            )
        ]
    )
periods = {
    288: [1170, 3555.47],
    294: [10.4227],
    358: [25.304, 50.6],
    379: [14.141, 7.07],
    422: [25.978, 12.79],
    457: [21.953],
    465: [10.936],
    469: [17.5727, 13.122],
}


def normalize(mat):
    return mat / np.linalg.norm(mat, axis=1)[:, None]


def prepare(n):
    x = np.array(
        sorted(
            [np.median(v, axis=0) for v in measure[n].values()], key=lambda row: row[0]
        )
    )
    # One median datum per Gaia visit. Phase is in radians in DR4.
    t, ra, dec, g, m, phase = x.T[:6]
    ra = np.radians(ra)
    dec = np.radians(dec)
    u = np.stack([np.cos(ra) * np.cos(dec), np.sin(ra) * np.cos(dec), np.sin(dec)], 1)
    # Recover the approximate observer distance from the product of distances
    # implicit in reduced G. Approximate the Sun by the barycenter and solve
    # d * |Gaia + d * line_of_sight| by Newton iteration. Then correct light time.
    product = 10 ** ((g - m) / 5)
    pos = x[:, 6:]
    d = np.sqrt(product)
    for _ in range(8):
        vec = pos + d[:, None] * u
        r = np.linalg.norm(vec, axis=1)
        d -= (d * r - product) / (r + d * np.sum(u * vec, axis=1) / r)
    # Observer-Sun phase bisector. Its sign cancels in the squared projection.
    v = normalize(u + normalize(vec))
    return t - d / 173.1446327, v, phase, m


def axes(lon, lat):
    z = np.array([np.cos(lon) * np.cos(lat), np.sin(lon) * np.cos(lat), np.sin(lat)])
    x = np.array([-np.sin(lon), np.cos(lon), 0])
    return x, np.cross(z, x), z


def fit(n, prior, train, sets):
    t, v, phase, m = sets
    # frequency offset in rotations over the span
    off = t - t.mean()
    span = np.ptp(t)
    cycles = 24 * off / prior
    window = max(0.75, 24 * span / prior * (0.002 if n != 288 else 0.25))

    # Projected area of an ellipsoid with a=1, c=b*k. Constants absorb
    # albedo and size. Linear phase correction, no surface variegation.
    def predicted(p):
        lon, lat, df, shift, b, k, s, h = p
        x, y, z = axes(lon, lat)
        w = 2 * np.pi * (cycles + df * off / span) + shift
        Y = (v @ y) * np.cos(w) - (v @ x) * np.sin(w)
        return (
            h
            + s * phase
            - 1.25
            * np.log10(1 + (b**-2 - 1) * Y**2 + ((b * k) ** -2 - 1) * (v @ z) ** 2)
        )

    m0 = m[train]
    s, h = np.polyfit(phase[train], m0, 1)
    # rank orientation/frequency seeds using first-order area harmonics
    resid = m0 - (s * phase[train] + h)
    dt = off[train] / span
    df = np.linspace(-window, window, int(window * 18) + 3)
    theta = 4 * np.pi * (cycles[train][None, :] + df[:, None] * dt)
    cw, sw = np.cos(theta), np.sin(theta)
    seeds = []
    for i in range(120):
        lon = i * 2.39996323
        lat = np.arcsin((i + 0.5) / 60 - 1)
        x, y, z = axes(lon, lat)
        xv, yv = v[train] @ x, v[train] @ y
        c = yv * yv - xv * xv
        u = 2 * xv * yv
        a = np.sum((cw * c - sw * u) * resid, axis=1)
        b = np.sum((sw * c + cw * u) * resid, axis=1)
        amp = np.hypot(a, b)
        j = amp.argmax()
        seeds.append((-amp[j], lon, lat, df[j], np.arctan2(b[j], -a[j]) * 0.5))
    results = []
    for score, lon, lat, f, phi in sorted(seeds)[:16]:
        p = [lon, lat, f, phi, 0.8, 0.9, np.clip(s, 0.1, 4), h + 0.1]
        sol = least_squares(
            lambda p: (predicted(p) - m)[train],
            p,
            loss="soft_l1",
            f_scale=0.025,
            max_nfev=80,
            bounds=(
                [-np.inf, -np.inf, -window, -np.inf, 0.25, 0.4, 0, 0],
                [np.inf, np.inf, window, np.inf, 1, 1, 5, 20],
            ),
        )
        p = sol.x
        delta = np.abs(predicted(p) - m)
        results.append(
            (
                sol.cost,
                24 / (24 / prior + p[2] / span),
                p[4],
                p[4] * p[5],
                delta[train].mean(),
                delta[~train].mean() if any(~train) else 0,
            )
        )
    return min(results)


rows = []
for n, ps in periods.items():
    t, v, a, m = sets = prepare(n)
    # group visits within one day
    group = np.cumsum(np.r_[0, np.diff(t) > 1])
    for prior in ps:
        metrics = []
        for j in range(6):
            train = group % 5 != j
            s, h = np.polyfit(a[train], m[train], 1)
            base = np.abs(s * a + h - m)
            metrics.append(
                [*fit(n, prior, train, sets)[1:], base[~train].mean() if j < 5 else 0]
            )
        F = np.array(metrics)
        if not np.isfinite(F).all():
            raise ValueError("nonfinite fit")
        rows.append(
            [
                n,
                len(t),
                prior,
                *np.round(F[-1, :3], 5),
                *np.round(np.ptp(F[:, 1:3], axis=0), 3),
                *np.round(F[:5, 4:].mean(0), 4),
                int(sum(F[:5, 4] < F[:5, 5])),
            ]
        )
        print(
            n,
            prior,
            "full",
            np.round(F[-1, :4], 5),
            "range",
            np.round(np.ptp(F[:, 1:3], axis=0), 2),
            "test/base",
            np.round(F[:5, 4:].mean(0), 4),
            "win",
            sum(F[:5, 4] < F[:5, 5]),
            flush=True,
        )

with (root / "research/gaia-fit-check.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(
        [
            "number",
            "visits",
            "trial_h",
            "fit_h",
            "b_a",
            "c_a",
            "b_a_span",
            "c_a_span",
            "test_mae_mag",
            "phase_only_mae_mag",
            "folds_improved",
        ]
    )
    writer.writerows(rows)
