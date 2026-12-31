"""Runs without the internet: point cloud colors match the OpenStreet3D design."""

import numpy as np

from openstreet3d.photos.colors import INTENSITY, intensity_scale, ramp_table


def test_ramp_runs_from_blue_to_red():
    table = ramp_table()
    assert table.shape == (256, 3)
    assert tuple(table[0]) == (0x0F, 0x3F, 0xFF) and tuple(table[-1]) == (0xF2, 0x26, 0x1A)
    assert len(INTENSITY) == 8


def test_street_scale_keeps_asphalt_blue_and_paint_red():
    asphalt, paint, sign = intensity_scale(np.array([3.0, 21.0, 255.0]))
    assert asphalt < 0.1 and paint == 1 and sign == 1


def test_other_sensors_get_a_log_scale():
    scaled = intensity_scale(np.array([0, 100, 5000, 60000]))
    assert scaled[0] == 0 and scaled[-1] == 1 and np.all(np.diff(scaled) > 0)
    assert intensity_scale(np.array([])).size == 0
