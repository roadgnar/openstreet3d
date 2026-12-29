"""The open web addresses behind openstreet3d.org. No key needed."""

import json
import os
import re
from functools import lru_cache
from pathlib import Path

import requests

SITE = os.environ.get("OPENSTREET3D_SITE", "https://openstreet3d.org").rstrip("/")
CACHE = Path(os.environ.get("OPENSTREET3D_CACHE", Path.home() / ".cache" / "openstreet3d"))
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


def saved(url, name):
    """Download once, then read from disk. A half finished download is never kept."""
    path = CACHE / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_name(f"{path.name}.{os.getpid()}.part")
        part.write_bytes(get(url).content)
        part.replace(path)
    return path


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
