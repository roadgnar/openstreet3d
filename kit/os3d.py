#!/usr/bin/env python3
"""OpenStreet3D kit. Python 3.9+, no installs needed.

  python3 kit/os3d.py next [--state ca] [--school mit]   find a city that needs work
  python3 kit/os3d.py new ca/los-angeles my-street       start a block
  python3 kit/os3d.py check [path]                       check everything, or one block
  python3 kit/os3d.py index                              rebuild index.json and cities/README.md

Add --json to `next` or `check` for machine readable output.
"""
import argparse
import datetime
import json
import math
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent.parent
CITIES = ROOT / "cities"
SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
CITY_STATUS = ("coming_soon", "planned", "in_progress", "live")
BLOCK_STATUS = ("draft", "review", "live")
KINDS = ("building", "road", "sidewalk", "marking", "sign", "signal", "light", "tree", "furniture", "utility", "other")
BASIS = ("measured", "traced", "inferred")
MAX_FILE = 5_000_000
# Showcase projects: limits match showcase/project.schema.json.
SHOWCASE_TEXT = {"name": 80, "by": 80, "summary": 160, "hook": 240, "background": 1500}
STORY_TEXT = {"built": 1500, "uses": 1500, "found": 1500, "next": 800}
SHOWCASE_KEYS = {"id", "name", "by", "by_url", "summary", "hook", "date", "streets", "background", "story", "repo", "live", "image", "media", "links"}
MONTH = re.compile(r"^[0-9]{4}-(0[1-9]|1[0-2])$")
VIDEO_ID = {"youtube": re.compile(r"^[A-Za-z0-9_-]{11}$"), "vimeo": re.compile(r"^[0-9]{1,12}$")}
HEAVY = {".las", ".laz", ".pcd", ".ply", ".e57", ".mp4", ".mov", ".zip", ".tif", ".tiff", ".bag", ".mcap"}


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def dump(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def rel(path):
    try:
        return path.resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return str(path)


def number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def point(v, size):
    return isinstance(v, list) and len(v) == size and all(number(x) for x in v)


def text(v):
    return isinstance(v, str) and bool(v.strip())


def date(v):
    try:
        return isinstance(v, str) and len(v) == 10 and bool(datetime.date.fromisoformat(v))
    except ValueError:
        return False


def https(v):
    """A plain https link: no other scheme, no login in it, no spaces or quotes."""
    if not isinstance(v, str) or len(v) > 500 or re.search(r"[\s\"'<>\\]", v):
        return False
    try:
        u = urlsplit(v)
        return u.scheme == "https" and bool(u.hostname) and "@" not in u.netloc and u.port in (None, 443)
    except ValueError:
        return False


def video(src):
    """("file", src), ("youtube", id) or ("vimeo", id) for a video link, or None if it can't be shown."""
    if not https(src):
        return None
    u = urlsplit(src)
    host, path = u.hostname.lower(), u.path
    if host in ("youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be"):
        if host == "youtu.be":
            vid = path.strip("/")
        elif path == "/watch":
            vid = (parse_qs(u.query).get("v") or [""])[0]
        else:
            parts = path.strip("/").split("/")
            vid = parts[1] if len(parts) == 2 and parts[0] in ("embed", "shorts", "live") else ""
        return ("youtube", vid) if VIDEO_ID["youtube"].match(vid) else None
    if host in ("vimeo.com", "www.vimeo.com", "player.vimeo.com"):
        parts = path.strip("/").split("/")
        if host == "player.vimeo.com":
            vid = parts[1] if len(parts) == 2 and parts[0] == "video" else ""
        else:
            vid = parts[0] if len(parts) == 1 else ""
        return ("vimeo", vid) if VIDEO_ID["vimeo"].match(vid) else None
    return ("file", src) if path.lower().endswith((".mp4", ".webm")) else None


def check_project(p):
    """Return a list of plain English problems with one showcase project."""
    if not isinstance(p, dict):
        return ["must be an object"]
    out = [f"{k} is not part of the template" for k in sorted(set(p) - SHOWCASE_KEYS)]
    if not (isinstance(p.get("id"), str) and SLUG.match(p["id"]) and len(p["id"]) <= 60):
        out.append("id is missing: lower case letters, numbers and hyphens, up to 60")
    for key, most in SHOWCASE_TEXT.items():
        if not text(p.get(key)):
            out.append(f"{key} is missing")
        elif len(p[key]) > most:
            out.append(f"{key} is longer than {most} characters")
    if not (isinstance(p.get("date"), str) and MONTH.match(p["date"])):
        out.append("date must be YYYY-MM")
    streets = p.get("streets")
    if not (isinstance(streets, list) and 1 <= len(streets) <= 10 and all(text(s) and len(s) <= 120 for s in streets)):
        out.append("streets must list 1 to 10 streets, block ids, cities or addresses, each up to 120 characters")
    media = []                          # (name, item) for every picture and video, wherever it sits
    story = p.get("story")
    if not isinstance(story, dict):
        out.append("story is missing: it needs built, uses and found")
    else:
        out += [f"story.{k} is not part of the template" for k in sorted(set(story) - set(STORY_TEXT))]
        for key, most in STORY_TEXT.items():
            if key == "next" and key not in story:
                continue
            part, name = story.get(key), f"story.{key}"
            if isinstance(part, dict):      # {"text": ..., "media": [...]}
                out += [f"{name}.{k} is not part of the template" for k in sorted(set(part) - {"text", "media"})]
                media += listed(part.get("media", []), f"{name}.media", out)
                part, name = part.get("text"), f"{name}.text"
            if not text(part):
                out.append(f"{name} is missing")
            elif len(part) > most:
                out.append(f"{name} is longer than {most} characters")
    for key in ("repo", "image", "by_url", "live"):
        if key not in p:
            if key in ("repo", "image"):
                out.append(f"{key} is missing: it needs an https link")
        elif not https(p[key]):
            out.append(f"{key} must be an https link")
    links = p.get("links", [])
    if not (isinstance(links, list) and len(links) <= 20):
        out.append("links must be a list of up to 20 links")
        links = []
    for i, link in enumerate(links):
        if not isinstance(link, dict) or set(link) != {"label", "url"}:
            out.append(f"links[{i}] needs a label and a url, and nothing else")
        elif not (text(link["label"]) and len(link["label"]) <= 100):
            out.append(f"links[{i}].label is missing: up to 100 characters")
        elif not https(link["url"]):
            out.append(f"links[{i}].url must be an https link")
    media = listed(p.get("media", []), "media", out) + media
    if len(media) > 12:
        out.append(f"{len(media)} pictures and videos is too many: keep it to 12 in all")
    for name, m in media:
        out += check_medium(m, name)
        if isinstance(m, dict) and "poster" in m and m["poster"] == p.get("image"):
            out.append(f"{name}.poster is the card picture: use a frame from the video")
    return out


def listed(media, name, out):
    """[(name, item)] for a media list, noting in out if it is not a list."""
    if not isinstance(media, list):
        out.append(f"{name} must be a list of pictures and videos")
        return []
    return [(f"{name}[{i}]", m) for i, m in enumerate(media)]


def check_medium(m, name):
    """Return a list of plain English problems with one picture or video."""
    if not isinstance(m, dict):
        return [f"{name} must be an object"]
    out = [f"{name}.{k} is not part of the template" for k in sorted(set(m) - {"type", "src", "caption", "poster"})]
    if m.get("type") not in ("image", "video"):
        out.append(f'{name}.type must be "image" or "video"')
    if not (text(m.get("caption")) and len(m["caption"]) <= 200):
        out.append(f"{name}.caption is missing: say what is in it, up to 200 characters")
    if not https(m.get("src")):
        out.append(f"{name}.src must be an https link")
    elif m.get("type") == "video" and not video(m["src"]):
        out.append(f"{name}.src must be an .mp4 or .webm file, or a YouTube or Vimeo link")
    if "poster" in m:
        if m.get("type") != "video" or not video(m.get("src")) or video(m["src"])[0] != "file":
            out.append(f"{name}.poster only goes with an .mp4 or .webm video")
        elif not https(m["poster"]):
            out.append(f"{name}.poster must be an https link")
    return out


def check_showcase(path=None):
    """Return a list of plain English problems with showcase/projects.json."""
    path = path or ROOT / "showcase" / "projects.json"
    try:
        projects = load(path)
    except (OSError, ValueError) as e:
        return [f"cannot be read: {e}"]
    if not isinstance(projects, list):
        return ["must be a list of projects"]
    out, seen = [], set()
    for i, p in enumerate(projects):
        name = p.get("id") if isinstance(p, dict) and isinstance(p.get("id"), str) and p["id"] else f"[{i}]"
        out += [f"{name}: {m}" for m in check_project(p)]
        if name in seen:
            out.append(f'id "{name}" is used twice')
        seen.add(name)
    return out


def check_block(folder, city_id=None):
    """Return a list of plain English problems with one block."""
    path = folder / "block.json"
    if not path.is_file():
        return ["block.json is missing"]
    try:
        b = load(path)
    except ValueError as e:
        return [f"block.json is not valid JSON: {e}"]
    if not isinstance(b, dict):
        return ["block.json must be an object"]
    out = []
    if b.get("spec") != "0.1":
        out.append('spec must be "0.1"')
    if b.get("id") != folder.name or not SLUG.match(folder.name):
        out.append(f'id must match the folder name "{folder.name}", in lower case with hyphens')
    if city_id and b.get("city") != city_id:
        out.append(f'city must be "{city_id}"')
    if not text(b.get("name")):
        out.append("name is missing")
    status = b.get("status")
    if status not in BLOCK_STATUS:
        out.append(f"status must be one of {', '.join(BLOCK_STATUS)}")
    if not text(b.get("attribution")):
        out.append("attribution is missing")
    origin = b.get("origin")
    if not (point(origin, 2) and -180 <= origin[0] <= 180 and -90 <= origin[1] <= 90):
        out.append("origin must be [longitude, latitude]")
    elif origin == [0, 0]:
        out.append("origin is still [0, 0]: set it to the middle of the block")

    ids = set()
    sources = b.get("sources")
    if not isinstance(sources, list):
        out.append("sources must be a list")
        sources = []
    for i, s in enumerate(sources):
        if not isinstance(s, dict):
            out.append(f"sources[{i}] must be an object")
            continue
        for key in ("id", "title", "url", "license"):
            if not text(s.get(key)):
                out.append(f"sources[{i}].{key} is missing")
        if not date(s.get("date")):
            out.append(f"sources[{i}].date must be YYYY-MM-DD")
        if isinstance(s.get("id"), str):
            if s["id"] in ids:
                out.append(f'source id "{s["id"]}" is used twice')
            ids.add(s["id"])

    seen = set()
    elements = b.get("elements")
    if not isinstance(elements, list):
        out.append("elements must be a list")
        elements = []
    for i, e in enumerate(elements):
        if not isinstance(e, dict):
            out.append(f"elements[{i}] must be an object")
            continue
        name = e.get("id") if text(e.get("id")) else f"elements[{i}]"
        if not text(e.get("id")):
            out.append(f"{name}.id is missing")
        elif e["id"] in seen:
            out.append(f'element id "{name}" is used twice')
        seen.add(name)
        if e.get("kind") not in KINDS:
            out.append(f"{name}: kind must be one of {', '.join(KINDS)}")
        if e.get("basis") not in BASIS:
            out.append(f"{name}: basis must be one of {', '.join(BASIS)}")
        if not isinstance(e.get("source"), str) or e["source"] not in ids:
            out.append(f"{name}: source must be the id of an entry in sources")
        shapes = [k for k in ("polygon", "line", "point") if k in e]
        if len(shapes) != 1:
            out.append(f"{name}: needs exactly one of polygon, line or point")
        elif shapes[0] == "point":
            if not point(e["point"], 3):
                out.append(f"{name}: point must be [east, north, up] in metres")
        else:
            least = 3 if shapes[0] == "polygon" else 2
            pts = e[shapes[0]]
            if not (isinstance(pts, list) and len(pts) >= least and all(point(p, 2) for p in pts)):
                out.append(f"{name}: {shapes[0]} needs at least {least} [east, north] points in metres")
        if "height" in e and not (number(e["height"]) and e["height"] > 0):
            out.append(f"{name}: height must be a number of metres above 0")
        if e.get("kind") == "building" and "height" not in e:
            out.append(f"{name}: a building needs a height")
    if status in ("review", "live") and not (sources and elements):
        out.append(f"a block in {status} needs at least one source and one element")
    return out


def check_all():
    """Return {path: [problems]} for the whole repo."""
    bad = {}

    def add(path, message):
        bad.setdefault(rel(path), []).append(message)

    for state_dir in sorted(p for p in CITIES.iterdir() if p.is_dir()):
        sfile = state_dir / "state.json"
        try:
            state = load(sfile)
            if state.get("code") != state_dir.name.upper() or not text(state.get("name")):
                add(sfile, "code must match the folder and name must be set")
        except (OSError, ValueError) as e:
            add(sfile, f"cannot be read: {e}")
        for city_dir in sorted(p for p in state_dir.iterdir() if p.is_dir()):
            cid = f"{state_dir.name}/{city_dir.name}"
            cfile = city_dir / "city.json"
            try:
                c = load(cfile)
            except (OSError, ValueError) as e:
                add(cfile, f"cannot be read: {e}")
                continue
            if not SLUG.match(city_dir.name):
                add(city_dir, "folder must be lower case with hyphens")
            if c.get("id") != cid:
                add(cfile, f'id must be "{cid}"')
            if not text(c.get("name")):
                add(cfile, "name is missing")
            if c.get("status") not in CITY_STATUS:
                add(cfile, f"status must be one of {', '.join(CITY_STATUS)}")
            for key in ("schools", "public_data"):
                if not isinstance(c.get(key), list):
                    add(cfile, f"{key} must be a list")
            blocks = city_dir / "blocks"
            if blocks.is_dir():
                for folder in sorted(p for p in blocks.iterdir() if p.is_dir()):
                    for m in check_block(folder, cid):
                        add(folder, m)
    for folder in sorted(p for p in (ROOT / "examples").iterdir() if (p / "block.json").is_file()):
        for m in check_block(folder):
            add(folder, m)
    for m in check_showcase():
        add(ROOT / "showcase" / "projects.json", m)
    for base in (CITIES, ROOT / "examples"):
        for f in base.rglob("*"):
            if f.is_file() and (f.suffix.lower() in HEAVY or f.stat().st_size > MAX_FILE):
                add(f, "scans, video and files over 5 MB stay out of git: host the file and link to it")
    if not bad:
        fresh, index, listing = build_index(), ROOT / "index.json", CITIES / "README.md"
        if not index.is_file() or load(index) != fresh:
            add(index, "is out of date: run python3 kit/os3d.py index")
        if not listing.is_file() or listing.read_text(encoding="utf-8") != city_list(fresh):
            add(listing, "is out of date: run python3 kit/os3d.py index")
    return bad


def cities():
    return [load(p) for p in sorted(CITIES.glob("*/*/city.json"))]


def build_index():
    rows = []
    for c in cities():
        blocks = [load(p) for p in sorted((CITIES / c["id"] / "blocks").glob("*/block.json"))]
        rows.append({
            "id": c["id"], "name": c["name"], "status": c["status"], "schools": c["schools"],
            "public_data": bool(c["public_data"]),
            "blocks": [{"id": b["id"], "name": b["name"], "status": b["status"]} for b in blocks],
        })
    states = sorted(p.parent.name for p in CITIES.glob("*/state.json"))
    return {"spec": "0.1", "states": states, "cities": rows}


def city_list(index):
    """The human readable list in cities/README.md."""
    out = ["# Cities", "", "Made by `python3 kit/os3d.py index`. Do not edit by hand.", ""]
    for code in index["states"]:
        out += [f"## {load(CITIES / code / 'state.json')['name']}", ""]
        rows = [c for c in index["cities"] if c["id"].startswith(code + "/")]
        if rows:
            out += ["| City | Status | Blocks | Schools |", "|---|---|---|---|"]
            for c in rows:
                status = c["status"].replace("_", " ")
                out.append(f"| [{c['name']}]({c['id']}/city.json) | {status} | {len(c['blocks'])} | {', '.join(c['schools'])} |")
        else:
            out.append("No cities yet. Add one.")
        out.append("")
    return "\n".join(out)


def cmd_next(a):
    rows = build_index()["cities"]
    if a.state:
        rows = [r for r in rows if r["id"].startswith(a.state.lower() + "/")]
    if a.school:
        rows = [r for r in rows if any(a.school.lower() in s.lower() for s in r["schools"])]
    # cities with open source data come first, because a block can be built there today
    rows.sort(key=lambda r: (not r["public_data"], r["status"] == "coming_soon", len(r["blocks"]), r["id"]))
    rows = rows[: a.limit]
    if a.json:
        print(json.dumps(rows, indent=2, ensure_ascii=False))
        return 0
    if not rows:
        print("No city matches. Try without the filters.")
        return 1
    for r in rows:
        ready = "build now" if r["public_data"] else "scout"
        print(f"{r['id']:26} {ready:10} blocks: {len(r['blocks'])}  {', '.join(r['schools'])}")
    return 0


def cmd_new(a):
    cfile = CITIES / a.city / "city.json"
    if not re.match(r"^[a-z]{2}/[a-z0-9-]+$", a.city) or not cfile.is_file():
        print(f'No city "{a.city}". Run: python3 kit/os3d.py next')
        return 1
    if not SLUG.match(a.block):
        print("Block names use lower case letters, numbers and hyphens, like hollywood-blvd")
        return 1
    folder = CITIES / a.city / "blocks" / a.block
    if folder.exists():
        print(f"{rel(folder)} already exists")
        return 1
    folder.mkdir(parents=True)
    dump(folder / "block.json", {
        "spec": "0.1", "id": a.block, "name": a.block.replace("-", " ").title(), "city": a.city,
        "status": "draft", "origin": [0, 0], "attribution": "OpenStreet3D, built by Cyvl and contributors",
        "sources": [], "elements": [],
    })
    print(f"Created {rel(folder)}/block.json")
    print("Next: set origin, add sources, add elements. Field guide: spec/README.md")
    print(f"Then: python3 kit/os3d.py index && python3 kit/os3d.py check {rel(folder)}")
    return 0


def cmd_check(a):
    if a.path:
        folder = Path(a.path).resolve()
        folder = folder.parent if folder.name == "block.json" else folder
        parts = rel(folder).split("/")
        city = "/".join(parts[1:3]) if len(parts) == 5 and parts[0] == "cities" else None
        problems = check_block(folder, city)
        bad = {rel(folder): problems} if problems else {}
    else:
        bad = check_all()
    if a.json:
        print(json.dumps({"ok": not bad, "problems": bad}, indent=2))
    elif bad:
        for path, problems in bad.items():
            print(path)
            for m in problems:
                print(f"  {m}")
    else:
        print("All good")
    return 1 if bad else 0


def cmd_index(a):
    fresh = build_index()
    dump(ROOT / "index.json", fresh)
    (CITIES / "README.md").write_text(city_list(fresh), encoding="utf-8")
    print("Wrote index.json and cities/README.md")
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    n = sub.add_parser("next", help="find a city that needs work")
    n.add_argument("--state")
    n.add_argument("--school")
    n.add_argument("--limit", type=int, default=10)
    n.add_argument("--json", action="store_true")
    n.set_defaults(run=cmd_next)
    w = sub.add_parser("new", help="start a block")
    w.add_argument("city")
    w.add_argument("block")
    w.set_defaults(run=cmd_new)
    c = sub.add_parser("check", help="check everything, or one block")
    c.add_argument("path", nargs="?")
    c.add_argument("--json", action="store_true")
    c.set_defaults(run=cmd_check)
    sub.add_parser("index", help="rebuild index.json").set_defaults(run=cmd_index)
    a = p.parse_args(argv)
    return a.run(a)


if __name__ == "__main__":
    sys.exit(main())
