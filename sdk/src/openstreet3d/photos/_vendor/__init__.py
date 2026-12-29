"""Math copied unchanged from Cyvl's own code.

These functions are byte-for-byte the production pipeline's projection math,
so SDK results match Cyvl's internal geolocation outputs exactly.
"""

from openstreet3d.photos._vendor.frustum import create_xyz_point_mask
from openstreet3d.photos._vendor.transform import H_to_R_and_T, apply_transform_to_xyz_points

__all__ = [
    "H_to_R_and_T",
    "apply_transform_to_xyz_points",
    "create_xyz_point_mask",
]
