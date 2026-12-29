"""Street photos matched to LiDAR: find a photo, project the scan into it, measure between two pixels.

    >>> import openstreet3d as os3d
    >>> scan = os3d.scan("somerville")
    >>> photo = scan.nearest_frame(-71.0995, 42.3876)
    >>> photo.show(overlay=photo.points_in_view())

This part started as Cyvl's cyvl-spatial-sdk. See NOTICE.
"""

from openstreet3d.photos.camera import Camera
from openstreet3d.photos.frame import Frame, Projected
from openstreet3d.photos.lidar import PointCloud
from openstreet3d.photos.measure import Measurement, measure
from openstreet3d.photos.scene import Scene, load_scene

__all__ = [
    "Camera",
    "Frame",
    "Measurement",
    "PointCloud",
    "Projected",
    "Scene",
    "load_scene",
    "measure",
]
