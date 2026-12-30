"""Local disk cache for downloaded artifacts (parquet, images, lidar crops)."""

import hashlib
import os
from pathlib import Path

import requests
from tqdm import tqdm


def cache_dir() -> Path:
    """Resolve the cache root (override with OPENSTREET3D_CACHE)."""
    root = os.environ.get("OPENSTREET3D_CACHE")
    if root:
        return Path(root)
    return Path.home() / ".cache" / "openstreet3d"


def cached_path(url: str, suffix: str = "") -> Path:
    """Deterministic cache location for a URL."""
    key = hashlib.sha256(url.encode()).hexdigest()[:24]
    name = Path(url.split("?")[0]).name or "artifact"
    return cache_dir() / "downloads" / f"{key}_{name}{suffix}"


def cached_download(url: str, *, progress: bool = True, timeout: int = 120) -> Path:
    """Download a URL once; subsequent calls return the cached file.

    Args:
        url: HTTP(S) URL to fetch.
        progress: Show a tqdm progress bar for large files.
        timeout: Per-request timeout in seconds.

    Returns:
        Path to the cached file.

    Raises:
        requests.HTTPError: On a non-2xx response.
        ValueError: If the cache entry is a link or not a plain file, or the
            downloads folder lands outside the cache folder.
    """
    from openstreet3d.api import inside

    destination = cached_path(url)
    inside(destination.parent, cache_dir().resolve())
    if destination.is_symlink() or (destination.exists() and not destination.is_file()):
        raise ValueError(f"{destination} is in the cache but is not a plain file. Delete it and try again.")
    if destination.exists():
        return destination
    destination.parent.mkdir(parents=True, exist_ok=True)
    inside(destination.parent, cache_dir().resolve())   # look again now the folder exists
    return download_to(url, destination, progress=progress, timeout=timeout)


def download_to(url: str, destination: Path, *, progress: bool = True, timeout: int = 120) -> Path:
    """Stream a URL into destination through a new temporary file, then swap it in.

    An interrupted download never leaves a truncated file behind, and a link
    already at destination is replaced rather than written through.

    Raises:
        requests.HTTPError: On a non-2xx response.
    """
    from openstreet3d.api import write_new

    response = requests.get(url, stream=True, timeout=timeout)
    response.raise_for_status()
    total = int(response.headers.get("content-length", 0))

    def chunks():
        with tqdm(
            total=total,
            unit="B",
            unit_scale=True,
            desc=destination.name,
            disable=not progress or total < 5_000_000,
        ) as bar:
            for chunk in response.iter_content(chunk_size=1 << 20):
                bar.update(len(chunk))
                yield chunk

    return write_new(destination, chunks())
