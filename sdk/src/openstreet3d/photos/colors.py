"""Point cloud colors from the OpenStreet3D design: blue for low, red for high.

Stops are blended in OKLab, so the steps look even.
"""

import numpy as np

INTENSITY = ["#0f3fff", "#1a80ff", "#18cfd6", "#3fdc78", "#b9e83c", "#ffc92c", "#ff7420", "#f2261a"]

# Intensity (0 to 255) and how far along the ramp it sits. Measured on OpenStreet3D
# scans: asphalt stays blue, walls land near green, lane paint and signs are red.
STREET = np.array([[0, 0], [4, 0.07], [7, 0.19], [10, 0.42], [13, 0.6], [17, 0.88], [21, 1]])

_TO_LMS = np.array(
    [
        [0.4122214708, 0.5363325363, 0.0514459929],
        [0.2119034982, 0.6806995451, 0.1073969566],
        [0.0883024619, 0.2817188376, 0.6299787005],
    ]
)
_TO_LAB = np.array(
    [
        [0.2104542553, 0.793617785, -0.0040720468],
        [1.9779984951, -2.428592205, 0.4505937099],
        [0.0259040371, 0.7827717662, -0.808675766],
    ]
)


def ramp_table(stops: list[str] = INTENSITY) -> np.ndarray:
    """Blend the stops into 256 colors, (256, 3) uint8."""
    srgb = np.array([[int(s[i : i + 2], 16) for i in (1, 3, 5)] for s in stops]) / 255
    linear = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    lab = np.cbrt(linear @ _TO_LMS.T) @ _TO_LAB.T
    at = np.linspace(0, len(stops) - 1, 256)
    lab = np.column_stack([np.interp(at, np.arange(len(stops)), c) for c in lab.T])
    linear = (lab @ np.linalg.inv(_TO_LAB).T) ** 3 @ np.linalg.inv(_TO_LMS).T
    linear = np.clip(linear, 0, 1)
    srgb = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)
    return np.round(srgb * 255).astype(np.uint8)


def intensity_scale(intensity: np.ndarray) -> np.ndarray:
    """Place LiDAR intensities along the ramp, 0 to 1.

    Files with values above 255 come from another kind of sensor, so they get a
    plain log scale up to their 98th percentile.
    """
    values = np.maximum(np.asarray(intensity, dtype=float), 0)
    if values.size and values.max() > 255:
        return np.clip(np.log1p(values) / np.log1p(max(np.percentile(values, 98), 1)), 0, 1)
    return np.interp(np.log1p(values), np.log1p(STREET[:, 0]), STREET[:, 1])


def colormap():
    """The ramp as a matplotlib colormap."""
    from matplotlib.colors import ListedColormap

    return ListedColormap(ramp_table() / 255, name="openstreet3d")
