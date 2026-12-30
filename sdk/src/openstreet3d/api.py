"""The open web addresses behind openstreet3d.org. No key needed."""

import json
import os
import re
import secrets
from functools import lru_cache
from pathlib import Path

import requests

SITE = os.environ.get("OPENSTREET3D_SITE", "https://openstreet3d.org").rstrip("/")
CACHE = Path(os.environ.get("OPENSTREET3D_CACHE", Path.home() / ".cache" / "openstreet3d"))
PLAIN = re.compile(r"[a-z0-9-]+")            # block ids and other names from the site
FILE = re.compile(r"[a-z0-9-]+(\.[a-z0-9]+)?")  # one part of a cache path, like usgs-1.json
SCAN = re.compile(r"[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?")  # one part of a scan file path; frame ids and layer names use capitals and _
web = requests.Session()
web.headers["User-Agent"] = "openstreet3d-python/0.1.0"


def get(url, **kw):
    url = url.replace("https://openstreet3d.org", SITE)   # so a local copy of the site can stand in
    r = web.get(url, timeout=kw.pop("timeout", 60), **kw)
    if not r.ok:
        try:
            why = r.json()["error"]["message"]
        except (ValueError, KeyError, TypeError):
            why = f"{r.status_code} from {url}"
        raise LookupError(why)
    return r


def plain(value, what="name", pattern=PLAIN):
    """A name the site sent back, checked so it is safe to put in a file name: only a-z, 0-9 and dashes,
    or whatever one-part pattern is given, such as SCAN."""
    if not isinstance(value, str) or not pattern.fullmatch(value):
        raise ValueError(f"The site sent a {what} that is not a plain name: {value!r}")
    return value


def inside(path, root):
    """Refuse a path that, with links followed, is not inside the cache folder."""
    if not path.resolve().is_relative_to(root):
        raise ValueError(f"{path} would land outside the cache folder {root}")


def plain_parts(name, pattern=FILE):
    """Split a path like "blocks/a-1.bin" into its parts, refusing it unless every part fits the pattern."""
    parts = name.split("/") if isinstance(name, str) else []
    if not parts or not all(pattern.fullmatch(p) for p in parts):
        raise ValueError(f"Not a plain cache file name: {name!r}")
    return parts


def write_new(path, data):
    """Write bytes, or a list of byte chunks, to path through a new temporary file, then swap it in.

    A half finished file is never left at path, and a link already at path is replaced, never followed."""
    part = path.with_name(f".{secrets.token_hex(8)}.part")   # short, so a long file name still fits
    fd = os.open(part, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o666)   # a new file, never a link
    try:
        with os.fdopen(fd, "wb") as out:
            for chunk in [data] if isinstance(data, (bytes, bytearray, memoryview)) else data:
                out.write(chunk)
        os.replace(part, path)
    except BaseException:
        part.unlink(missing_ok=True)
        raise
    return path


def saved(url, name):
    """Download once, then read from disk. A half finished download is never kept.

    name is a plain path inside the cache folder, like "blocks/davis-square-123.bin". Anything else is refused,
    and so is a cache entry that is a link, so files stay inside the cache folder."""
    parts = plain_parts(name)
    root = CACHE.resolve()
    path = root.joinpath(*parts)
    inside(path, root)
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise ValueError(f"{path} is in the cache but is not a plain file. Delete it and try again.")
    if path.exists():
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    data = get(url).content
    inside(path, root)   # look again just before writing, since the download can take a while
    return write_new(path, data)


@lru_cache
def blocks():
    """Streets that are ready to open by name."""
    return get(f"{SITE}/v1/blocks.json").json()["blocks"]


@lru_cache
def cities():
    """Every city on the list and its status."""
    return get(f"{SITE}/v1/cities.json").json()["cities"]


def layers(city):
    """What data a city has, as {name: {count, about, url}}."""
    return get(f"{SITE}/v1/cities/{_slug(city)}.json").json()["layers"]


def layer(city, name, geojson=False):
    """One data layer as a list of plain dicts, with lon and lat added. Pass geojson=True for the raw file."""
    have = layers(city)
    if name not in have:
        raise LookupError(f"{city} has no layer called {name}. Try one of: {', '.join(have)}")
    data = get(f"{SITE}/v1/cities/{_slug(city)}/{name}.geojson").json()
    if geojson:
        return data
    out = []
    for f in data["features"]:
        c = f["geometry"]["coordinates"]
        while isinstance(c[0], list):
            c = c[len(c) // 2]
        out.append({**f["properties"], "lon": c[0], "lat": c[1], "geometry": f["geometry"]})
    return out


def find(address):
    """Turn an address into [{address, lat, lon}]. US only."""
    return get(f"{SITE}/v1/find.json", params={"q": address}).json()["results"]


def place(at):
    """Read a block name, "lat,lon", (lat, lon) or an address. Returns (block or None, lat, lon)."""
    if not isinstance(at, str):
        lat, lon = at
        return None, float(lat), float(lon)
    m = re.fullmatch(r"\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*", at)
    if m:
        return None, float(m[1]), float(m[2])
    for b in blocks():
        if b["id"] == at:
            return b, b["origin"][1], b["origin"][0]
    if " " not in at.strip():
        raise LookupError(f'No street is called "{at}". Try one of: {", ".join(b["id"] for b in blocks())}, or use an address.')
    hit = find(at)[0]
    return None, hit["lat"], hit["lon"]


def _slug(city):
    return re.sub(r"[^a-z0-9]+", "-", city.split("/")[-1].lower()).strip("-")


def survey_index():
    return json.loads(saved(f"{SITE}/lib/usgs.json", "usgs-1.json").read_text())
