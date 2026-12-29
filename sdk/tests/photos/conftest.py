"""Shared fixtures: a fully offline mini scene built from the real export.

The fixture data was produced by the Somerville scan and verified against Cyvl's production geolocation
path (pose parity < 1e-4 m / 1e-5 deg / 1e-3 px).
"""

from pathlib import Path

import pytest

import openstreet3d.photos as scan3d
from openstreet3d.photos.backends import ParquetBackend

FIXTURE_DIR = Path(__file__).parent / "fixtures" / "mini_scene"
FRAME_ID = "GX010763_MP4_1763411255426418_front_3000"


@pytest.fixture()
def scene() -> scan3d.Scene:
    scene = scan3d.load_scene(backend=ParquetBackend(root=FIXTURE_DIR))
    # The fixture tile index stores a repo-relative COPC path; resolve it.
    tiles = scene.tiles
    for column in ("laz_url", "copc_url"):
        tiles[column] = str(FIXTURE_DIR / "mini.copc.laz")
    return scene


@pytest.fixture()
def frame(scene: scan3d.Scene) -> scan3d.Frame:
    return scene.frame(FRAME_ID)
