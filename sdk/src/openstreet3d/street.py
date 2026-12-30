"""A street as arrays you can use: xyz in metres, rgb, and what each point is."""

import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from openstreet3d.api import get, place, plain, saved

GROUND = (2, 12)   # aerial ground, and aerial ground added around a street scan


def open_street(at="davis-square", radius=80, color=True):
    """Open a street by block name, address, "lat,lon" or (lat, lon). Works almost anywhere in the US."""
    block, lat, lon = place(at)
    if block:
        name = plain(block["id"], "block id")
        info = get(block["info"]).json()
        points = info["points"]
        if type(points) is not int or points < 0:
            raise ValueError(f"The site sent a point count that is not a whole number: {points!r}")
        name = f"blocks/{name}-{points}.bin"   # only checked parts go in the file name
        raw = np.fromfile(saved(block["data"], name), "u1").reshape(-1, info["stride"])
        xyz = raw[:, :6].copy().view("<i2").astype("f4") / 100
        return Street(xyz, raw[:, 6:9].copy(), raw[:, 10].copy(), info)
    from openstreet3d import usgs
    return Street(*usgs.read(lat, lon, radius, color=color))


@dataclass
class Ground:
    """The ground as a square grid of heights. NaN where nothing was measured."""

    z: np.ndarray
    cell: float
    radius: float

    def at(self, x, y):
        n = len(self.z)
        i = np.clip(((np.asarray(x) + self.radius) / self.cell).astype(int), 0, n - 1)
        j = np.clip(((np.asarray(y) + self.radius) / self.cell).astype(int), 0, n - 1)
        return self.z[j, i]

    def mesh(self):
        """(vertices, triangles), ready for a simulator or a game engine."""
        n = len(self.z)
        c = (np.arange(n) + 0.5) * self.cell - self.radius
        ok = np.isfinite(self.z)
        ids = np.full((n, n), -1)
        ids[ok] = np.arange(ok.sum())
        gx, gy = np.meshgrid(c, c)
        a, b, d, e = ids[:-1, :-1], ids[:-1, 1:], ids[1:, :-1], ids[1:, 1:]
        full = (a >= 0) & (b >= 0) & (d >= 0) & (e >= 0)
        return np.c_[gx[ok], gy[ok], self.z[ok]], np.r_[np.c_[a[full], b[full], e[full]], np.c_[a[full], e[full], d[full]]]


class Street:
    """x is east, y is north and z is up, in metres from the middle of the block."""

    def __init__(self, xyz, rgb, kind, info):
        self.xyz, self.rgb, self.kind, self.info = xyz, rgb, kind, info

    def __len__(self):
        return len(self.xyz)

    def __repr__(self):
        return f"Street({self.info.get('name') or self.info['id']!r}, {len(self):,} points, {self.info['source']})"

    def to_lonlat(self, x, y):
        lon, lat = self.info["origin"]
        m = math.pi * 6378137 / 180
        return lon + np.asarray(x) / (m * math.cos(math.radians(lat))), lat + np.asarray(y) / m

    def to_local(self, lon, lat):
        a, b = self.info["origin"]
        m = math.pi * 6378137 / 180
        return (np.asarray(lon) - a) * m * math.cos(math.radians(b)), (np.asarray(lat) - b) * m

    def ground(self, cell=0.5):
        """Find the ground, leaving out cars, trees and buildings. Small gaps are filled, big ones stay empty."""
        r, n = self.info["radius"], int(2 * self.info["radius"] / cell)
        p = self.xyz[np.isin(self.kind, GROUND)]
        if len(p) < 1000:
            p = self.xyz
        ij = ((p[:, :2] + r) / cell).astype(int)
        ok = ((ij >= 0) & (ij < n)).all(1)
        ij, z = ij[ok], p[ok, 2]
        c = ij[:, 1] * n + ij[:, 0]
        order = np.lexsort((z, c))
        c, z = c[order], z[order]
        cells, start, count = np.unique(c, return_index=True, return_counts=True)
        grid = np.full(n * n, np.nan)
        grid[cells] = z[start + count // 4]   # low, but not the single lowest stray point
        g = grid.reshape(n, n)
        for _ in range(max(1, int(1.5 / cell))):
            around = np.stack([np.roll(g, s, a) for a in (0, 1) for s in (1, -1)])
            seen = np.isfinite(around)
            fill = np.where(seen, around, 0).sum(0) / np.maximum(seen.sum(0), 1)
            g = np.where(np.isnan(g) & (seen.sum(0) >= 2), fill, g)
        return Ground(g, cell, r)

    def section(self, a, b, width=0.5):
        """Slice between two (x, y) spots. Returns (distance along, height) in metres, sorted by distance."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        length = np.hypot(*(b - a))
        if length == 0:
            raise ValueError("Pick two different spots")
        u = (b - a) / length
        d = self.xyz[:, :2] - a
        along, side = d @ u, d @ np.array([-u[1], u[0]])
        keep = (along >= 0) & (along <= length) & (np.abs(side) < width / 2)
        out = np.c_[along[keep], self.xyz[keep, 2]]
        return out[np.argsort(out[:, 0])]

    def save(self, path, cell=0.5):
        """Write .ply, .laz, .las or .npz for points, or .obj for the ground surface. The file type comes from the name."""
        path = Path(path)
        kind = path.suffix.lower()
        if kind == ".ply":
            data = np.empty(len(self), [("x", "<f4"), ("y", "<f4"), ("z", "<f4"), ("red", "u1"), ("green", "u1"), ("blue", "u1")])
            data["x"], data["y"], data["z"] = self.xyz.T
            data["red"], data["green"], data["blue"] = self.rgb.T
            names = {"<f4": "float", "|u1": "uchar"}
            head = "".join(f"property {names[data.dtype[n].str]} {n}\n" for n in data.dtype.names)
            path.write_bytes(f"ply\nformat binary_little_endian 1.0\ncomment {self.info['credit']}\nelement vertex {len(self)}\n{head}end_header\n".encode() + data.tobytes())
        elif kind in (".las", ".laz"):
            import laspy
            las = laspy.create(point_format=7, file_version="1.4")
            las.header.scales, las.header.offsets = [0.001] * 3, [0, 0, 0]
            las.x, las.y, las.z = self.xyz.T
            las.red, las.green, las.blue = (self.rgb.astype("u2") * 257).T
            las.classification = np.where(np.isin(self.kind, GROUND), 2, 1)
            las.write(str(path))
        elif kind == ".npz":
            np.savez_compressed(path, xyz=self.xyz, rgb=self.rgb, kind=self.kind)
        elif kind == ".obj":
            v, f = self.ground(cell).mesh()
            with path.open("w") as out:
                out.write(f"# {self.info['credit']}\n")
                np.savetxt(out, v, "v %.3f %.3f %.3f")
                np.savetxt(out, f + 1, "f %d %d %d")
        else:
            raise ValueError("Use a file name that ends in .ply, .laz, .las, .npz or .obj")
        return path
