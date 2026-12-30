"""Scene artifact discovery and download (CDN-first, no credentials needed)."""

import logging
import os
from dataclasses import dataclass
from pathlib import Path

from openstreet3d.api import SCAN, inside, plain, plain_parts
from openstreet3d.photos.cache import cache_dir, download_to

logger = logging.getLogger(__name__)

CDN_DOMAIN = "https://dcygqrjfsypox.cloudfront.net"

# Where the public Somerville scan lives.
SOMERVILLE_PREFIX = "0e9ad4538ce0a1b7876a5bcfd6275a942b2f92472dfa4b85e93f424eb4a62eda"

LAYER_NAMES = [
    "rollup",
    "pavements",
    "distresses",
    "distressInspectionCells",
    "signs",
    "sam",
    "aboveGroundAssets",
    "panoramicImagery",
    "plainImagery",
    "streetviewImagePaths",
]


@dataclass(frozen=True)
class SceneSource:
    """Where a named scene's parquet artifacts live."""

    name: str
    base_url: str

    def artifact_url(self, relative: str) -> str:
        return f"{self.base_url}/{relative}"


SCENES = {
    "somerville": SceneSource(
        name="somerville",
        base_url=f"{CDN_DOMAIN}/{SOMERVILLE_PREFIX}/hackathon",
    ),
}


def scene_data_dir(name: str) -> Path:
    """Local directory holding a scene's downloaded parquet artifacts."""
    return cache_dir() / "scenes" / plain(name, "scene name")


def ensure_artifact(source: SceneSource, relative: str) -> Path:
    """Download one scene artifact into the scene cache if missing.

    Args:
        source: Scene source descriptor.
        relative: Artifact path relative to the scene base (e.g.
            "parquet/frames.parquet").

    Returns:
        Local path to the artifact.

    Raises:
        ValueError: If relative is not a plain path, or would land outside
            the cache folder.
    """
    parts = plain_parts(relative, SCAN)
    root = cache_dir().resolve()
    destination = root.joinpath("scenes", plain(source.name, "scene name"), *parts)
    inside(destination.parent, root)
    if destination.is_symlink():
        # Older versions linked artifacts here to a file in downloads/. Move that file over the link,
        # so nothing is fetched again; a link to anywhere else is dropped and the file fetched afresh.
        target = destination.resolve()
        if target == destination:
            pass   # another process has already moved it into place
        elif target.is_file() and target.parent == root / "downloads":
            try:
                os.replace(target, destination)
            except FileNotFoundError:
                pass   # another process moved it first
        elif destination.is_symlink():
            destination.unlink(missing_ok=True)
    inside(destination, root)
    if destination.exists():
        if not destination.is_file():
            raise ValueError(f"{destination} is in the cache but is not a plain file. Delete it and try again.")
        return destination
    destination.parent.mkdir(parents=True, exist_ok=True)
    inside(destination, root)   # look again now the folders exist
    download_to(source.artifact_url(relative), destination)
    logger.info("Fetched %s -> %s", relative, destination)
    return destination
