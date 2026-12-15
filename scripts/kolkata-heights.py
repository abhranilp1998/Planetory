"""Rebuild the local Google Research height layer (requires rasterio, pyproj, numpy).
Only read a 1.8 km window using GeoTIFF range requests. See assets/kolkata/credits.txt.
"""
from pathlib import Path
import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.windows import Window

SOURCE = "https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/3a024_2023_06_30/tile_Rzy3kb7_Y2U.tif"
WINDOW = Window(17920, 9216, 3584, 3584)
ROOT = Path(__file__).resolve().parents[1]


def build(height, presence, transform):
    # Centre the grid on the same local Mercator tangent frame as street-data.js.
    # Each output pixel uses the median of sixteen 1 m samples over a 4 m square.
    scale = 6371000 * np.cos(np.deg2rad(22.57))
    axis = np.arange(-839.5, 840)
    lon = 88.36 + np.rad2deg(axis / scale)
    lat = np.rad2deg(np.arctan(np.sinh(np.arcsinh(np.tan(np.deg2rad(22.57))) - axis / scale)))
    x, y = Transformer.from_crs(4326, 32645, always_xy=True).transform(*np.meshgrid(lon, lat))
    col, row = (~transform) * (x, y)
    ids = (row.astype(int), col.astype(int))
    confidence, h = presence[ids], height[ids]
    # Model confidence is an uncalibrated score. Suppress weak or invalid returns.
    mask = (confidence >= 0.50) & (h >= 2) & (h <= 100)
    samples = np.where(mask, h, np.inf).reshape(420, 4, 420, 4).transpose(0, 2, 1, 3).reshape(420, 420, 16)
    samples.sort(axis=2)
    count = np.isfinite(samples).sum(axis=2)
    median = np.take_along_axis(samples, (count // 2)[..., None], axis=2)[:, :, 0]
    data = np.where(count >= 8, np.rint(2 * median), 0).astype('uint8')
    with rasterio.open(ROOT / "dist/assets/kolkata/heights.png", "w",
                       driver="PNG", width=420, height=420, count=1, dtype="uint8") as output:
        output.write(data, 1)


if __name__ == "__main__":
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MULTIRANGE="YES"):
        with rasterio.open("/vsicurl/" + SOURCE) as src:
            build(src.read(2, window=WINDOW), src.read(3, window=WINDOW), src.window_transform(WINDOW))
