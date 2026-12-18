"""Run from repo root with laspy[lazrs], numpy, scipy, pyproj and shapely>=2.
Download public USGS EPT nodes once, retain only fitted roof plates in the app.
"""
import concurrent.futures
import json
from pathlib import Path
import subprocess
import tempfile

import laspy
import numpy as np
from pyproj import Transformer
from scipy import ndimage
import shapely as sh

SOURCE = 'https://usgs-lidar-public.s3.amazonaws.com/FL_Peninsular_Pinellas_2018/'
CACHE = Path(tempfile.gettempdir()) / 'pinellas-ept'
CACHE.mkdir(exist_ok=True)
CONFIG = Path('src/config')
project = Transformer.from_crs(4326, 3857, always_xy=True)
inverse = Transformer.from_crs(3857, 4326, always_xy=True)
cx, cy = project.transform(-82.8296, 27.97385)


def fetch(key):
    path = CACHE / Path(key).name
    if not path.exists():
        tmp = path.with_suffix('.part')
        subprocess.run(['curl', '--retry', '2', '-fsSL', SOURCE + key, '-o', tmp], check=True)
        tmp.replace(path)
    return path


xmin, ymin, _, xmax, _, _ = json.loads(fetch('ept.json').read_text())['bounds']


def nodes(root='0-0-0-0'):
    for key, count in json.loads(fetch(f'ept-hierarchy/{root}.json').read_text()).items():
        level, u, v, _ = map(int, key.split('-'))
        size = (xmax - xmin) / 2**level
        if xmin + u*size > cx+290 or xmin + (u+1)*size < cx-225:
            continue
        if ymin + v*size > cy+800 or ymin + (v+1)*size < cy-735:
            continue
        if count == -1:
            yield from nodes(key)
        elif count:
            yield key


def returns(key):
    las = laspy.read(fetch(f'ept-data/{key}.laz'))
    lon, lat = inverse.transform(np.asarray(las.x), np.asarray(las.y))
    # Same south/west metre axes as clearwater.json.
    x, z = 390+(27.971-lat)*110820, 30+(-82.83-lon)*98370
    keep = (x > -600) & (x < 620) & (z > -270) & (z < 130) & np.isin(las.classification, [2, 6])
    return np.array([x, z, las.z, las.classification])[:, keep]


# Breaks in each building's above-grade histogram, in metres. The first
# interval covers the mapped podium. Higher tiers follow the survey mask.
bands = {
    'Hyatt Regency': [18, 34, 45, 50, 60],
    'Wyndham Grand': [7, 14, 28, 50, 60],
    'Hilton Clearwater Beach': [5, 17, 28, 36],
    'Opal Sands Resort': [4, 11, 28, 51, 60],
    'Pier House 60': [20, 32, 38],
    'The Beachview Inn Clearwater Beach': [2, 8, 18],
    'SpringHill Suites Clearwater Beach': [8, 19, 28, 35],
    'Residence Inn Clearwater Beach': [20, 28],
}


def plates(x, z, limit):
    ix, iz = np.floor(x).astype(int), np.floor(z).astype(int)
    a, b = ix.min()-5, iz.min()-5
    mask = np.zeros((ix.max()-a+6, iz.max()-b+6), bool)
    mask[ix-a, iz-b] = True
    filled = ndimage.binary_fill_holes(ndimage.binary_closing(mask, iterations=2))
    labels, count = ndimage.label(filled)
    for i in range(1, count+1):
        u, v = np.where(labels == i)
        if len(u) < 55:
            continue
        cells = sh.box(u+a, v+b, u+a+1, v+b+1)
        shape = sh.coverage_union_all(cells).buffer(1.4).buffer(-1.4).intersection(limit)
        for part in sh.get_parts(shape):
            if part.area > 50:
                poly = part.simplify(1.45).exterior.coords
                yield [[round(s, 2), round(t, 2)] for s, t in list(poly)[:-1]]


def fit(name, p):
    footprint = sh.Polygon(p)
    a, b, c, d = footprint.bounds
    near = (X > a-15) & (X < c+15) & (Z > b-15) & (Z < d+15)
    ground = np.median(Y[near & (C == 2)])
    roof = near & (C == 6)
    x, z, h = X[roof], Z[roof], Y[roof]-ground
    inside = sh.contains_xy(footprint, x, z)
    x, z, h = x[inside], z[inside], h[inside]
    layers = []
    base = 0
    for lo, hi in zip(bands[name], bands[name][1:]):
        samples = h[(h >= lo) & (h < hi)]
        top = round(float(np.median(samples)), 2)
        outlines = [p] if not layers else list(plates(x[h >= lo], z[h >= lo], footprint))
        if outlines:
            layers.append(dict(base=base, top=top, samples=len(samples), outlines=outlines))
            base = top
    return dict(ground=round(float(ground), 2), layers=layers)


with concurrent.futures.ThreadPoolExecutor(5) as pool:
    X, Z, Y, C = np.hstack(list(pool.map(returns, list(nodes()))))
result = {}
for name, _, polygon in json.loads((CONFIG/'clearwater.json').read_text())['blocks']:
    if name in bands:
        result[name] = fit(name, polygon)
(CONFIG/'clearwaterHotels.json').write_text(json.dumps(result, allow_nan=False)+'\n')
