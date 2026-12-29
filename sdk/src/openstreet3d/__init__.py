"""Open any US street in 3D.

    >>> import openstreet3d as os3d
    >>> street = os3d.open("416 Broadway, Nashville TN")
    >>> street.save("broadway.ply")
    >>> ramps = os3d.layer("somerville", "ramps")
"""

from openstreet3d.api import blocks, cities, find, layer, layers
from openstreet3d.street import Ground, Street, open_street as open

__version__ = "0.1.0"
__all__ = ["Ground", "Street", "blocks", "cities", "find", "layer", "layers", "open", "scan"]


def scan(city="somerville"):
    """Street photos matched to LiDAR. Needs: pip install "openstreet3d[photos]" """
    try:
        from openstreet3d.photos import load_scene
    except ImportError as e:
        raise ImportError('Street photos need a few more packages. Run: pip install "openstreet3d[photos] @ '
                          'git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"') from e
    return load_scene(city)
