"""Runs without the internet: a made up street with a curb and a wall."""

import numpy as np
import pytest

from openstreet3d import api
from openstreet3d.street import Street
from openstreet3d.usgs import _inside


@pytest.fixture()
def street():
    r = np.random.default_rng(1)
    xy = r.uniform(-20, 20, (120_000, 2))
    z = np.where(xy[:, 0] > 5, 0.15, 0.0)   # sidewalk is 15 cm up
    wall = np.c_[np.full(3000, 12.0), r.uniform(-20, 20, 3000), r.uniform(0, 8, 3000)]
    xyz = np.r_[np.c_[xy, z], wall].astype("f4")
    kind = np.r_[np.full(len(xy), 2), np.full(len(wall), 1)].astype("u1")
    info = {"id": "test", "origin": [-86.7776, 36.1611], "radius": 20, "credit": "Test", "source": "Test"}
    return Street(xyz, np.full((len(xyz), 3), 128, "u1"), kind, info)


def test_ground_keeps_the_curb_and_drops_the_wall(street):
    g = street.ground(0.5)
    assert abs(g.at(0, 0)) < 0.01 and abs(g.at(10, 0) - 0.15) < 0.01
    assert np.nanmax(g.z) < 0.2


def test_ground_mesh_faces_up(street):
    v, f = street.ground(1).mesh()
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    assert (np.cross(b - a, c - a)[:, 2] > 0).all()


def test_section_measures_the_curb(street):
    s = street.section((0, 0), (10, 0), width=1)
    assert s[:, 0].min() >= 0 and s[:, 0].max() <= 10
    assert abs(np.median(s[s[:, 0] > 6, 1]) - np.median(s[s[:, 0] < 4, 1]) - 0.15) < 0.01


def test_places_round_trip(street):
    x, y = street.to_local(*street.to_lonlat(12.0, -7.0))
    assert abs(x - 12) < 1e-6 and abs(y + 7) < 1e-6


def test_files_open_again(street, tmp_path):
    import laspy
    las = laspy.read(street.save(tmp_path / "a.laz"))
    assert len(las.x) == len(street) and abs(las.x.max() - street.xyz[:, 0].max()) < 0.002
    ply = street.save(tmp_path / "a.ply").read_bytes()
    assert len(ply) == ply.index(b"end_header\n") + 11 + len(street) * 15
    assert np.load(street.save(tmp_path / "a.npz"))["xyz"].shape == street.xyz.shape
    assert street.save(tmp_path / "a.obj").read_text().count("\nf ") > 100
    with pytest.raises(ValueError):
        street.save(tmp_path / "a.xyz")


def test_place_reads_coordinates():
    assert api.place("36.1610, -86.7775") == (None, 36.161, -86.7775)
    assert api.place((36.0, -86.0)) == (None, 36.0, -86.0)


def test_inside():
    box = [[0, 0], [2, 0], [2, 2], [0, 2]]
    assert _inside(1, 1, box) and not _inside(3, 1, box)
