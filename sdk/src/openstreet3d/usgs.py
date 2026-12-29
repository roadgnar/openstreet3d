"""Any US street, from the free LiDAR that the US Geological Survey flies over the country."""

import io
import math
from concurrent.futures import ThreadPoolExecutor

import laspy
import numpy as np
from PIL import Image

from openstreet3d.api import get, survey_index

EARTH = 6378137.0
ROOT = "https://s3-us-west-2.amazonaws.com/usgs-lidar-public"
PHOTOS = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage"


def _inside(x, y, ring):
    hit, j = False, len(ring) - 1
    for i in range(len(ring)):
        (ax, ay), (bx, by) = ring[i], ring[j]
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            hit = not hit
        j = i
    return hit


def surveys(lat, lon):
    """Which surveys cover a spot, newest first."""
    hit = [(year or 0, name) for name, year, _, rings in survey_index() if any(_inside(lon, lat, r) for r in rings)]
    return [{"name": n, "year": y} for y, n in sorted(hit, reverse=True)]


def read(lat, lon, radius=80, detail=1_100_000, color=True):
    """Points around a spot as (xyz, rgb, kind, info). x is east, y is north, z is up, all in metres."""
    found = surveys(lat, lon)
    if not found:
        raise LookupError("The US Geological Survey has no open LiDAR here yet. Try a street nearby.")
    why = None
    for s in found[:4]:
        try:
            return _read(s, lat, lon, radius, detail, color)
        except (LookupError, OSError, ValueError) as e:
            why = e
    raise LookupError(f"Could not read the LiDAR here: {why}")


def _read(survey, lat, lon, radius, detail, color):
    base = f"{ROOT}/{survey['name']}"
    k = math.cos(math.radians(lat))   # web map metres are stretched by 1 / cos(latitude)
    cx, cy = EARTH * math.radians(lon), EARTH * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
    r = radius / k
    x0, y0, _, x1 = get(f"{base}/ept.json").json()["bounds"][:4]
    side = x1 - x0
    tree = get(f"{base}/ept-hierarchy/0-0-0-0.json").json()

    def near(d, x, y, _z):
        w = side / 2**d
        a, b = x0 + x * w, y0 + y * w
        return math.hypot(max(a - cx, 0, cx - a - w), max(b - cy, 0, cy - b - w)) < r

    nodes, level, points = [], [(0, 0, 0, 0)], 0
    while level and points < detail and len(nodes) < 420:
        below = []
        for n in level:
            key = "-".join(map(str, n))
            c = tree.get(key)
            if c is None:
                continue
            if c == -1:
                tree.update(get(f"{base}/ept-hierarchy/{key}.json").json())
                c = tree[key]
            if c > 0:
                nodes.append(key)
                points += c * min(1, math.pi * r * r / (side / 2 ** n[0]) ** 2)
            kids = [(n[0] + 1, n[1] * 2 + (i & 1), n[2] * 2 + (i >> 1 & 1), n[3] * 2 + (i >> 2)) for i in range(8)]
            below += [m for m in kids if near(*m)]
        level = below

    def one(key):
        las = laspy.read(io.BytesIO(get(f"{base}/ept-data/{key}.laz").content))
        x, y, c = np.asarray(las.x) - cx, np.asarray(las.y) - cy, np.asarray(las.classification)
        keep = (x * x + y * y < r * r) & (c != 7) & (c != 18)
        return np.c_[x[keep] * k, y[keep] * k, np.asarray(las.z)[keep], c[keep]]

    with ThreadPoolExecutor(8) as pool:
        photo = pool.submit(_photo, cx, cy, r) if color else None
        a = np.concatenate(list(pool.map(one, nodes)) or [np.empty((0, 4))])
        if len(a) < 4000:
            raise LookupError("the scan is too thin on this street")
        a = np.random.default_rng(7).permutation(a)
        ground = a[a[:, 3] == 2, 2] if (a[:, 3] == 2).sum() > 200 else a[:, 2]
        zero, low = np.median(ground), np.quantile(ground, 0.002) - 3
        a = a[(a[:, 2] > low) & (a[:, 2] < zero + 420)]
        xyz, kind = a[:, :3].astype("f4"), a[:, 3].astype("u1")
        xyz[:, 2] = a[:, 2] - zero
        rgb = np.full((len(a), 3), (196, 184, 170), "u1")
        rgb[kind == 2], rgb[(kind >= 3) & (kind <= 5)] = (150, 148, 144), (98, 124, 78)
        img = photo.result() if photo else None
    source = f"US Geological Survey 3DEP LiDAR, {survey['name']}"
    if img is not None:
        h, w = img.shape[:2]
        u = np.clip(((xyz[:, 0] / radius + 1) / 2 * w).round().astype(int), 0, w - 1)
        v = np.clip(((1 - xyz[:, 1] / radius) / 2 * h).round().astype(int), 0, h - 1)
        rgb = (255 * (img[v, u] / 255.0) ** 0.7).astype("u1")
        source += ", colored from NAIP aerial photos"
    info = {"id": f"{lat:.5f},{lon:.5f}", "name": "", "kind": "aerial", "origin": [lon, lat], "radius": radius, "points": len(xyz),
            "ground_elevation": round(float(zero), 2), "captured": str(survey["year"] or "unknown"), "source": source,
            "license": "public-domain", "credit": "Data from the US Geological Survey and USDA"}
    return xyz, rgb, kind, info


def _photo(cx, cy, r):
    try:
        res = get(PHOTOS, params={"bbox": f"{cx - r},{cy - r},{cx + r},{cy + r}", "bboxSR": 3857, "imageSR": 3857,
                                  "size": "768,768", "format": "jpg", "f": "image"})
        return np.asarray(Image.open(io.BytesIO(res.content)).convert("RGB"))
    except (LookupError, OSError):
        return None   # the shape still works without color
