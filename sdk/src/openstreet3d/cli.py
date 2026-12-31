"""openstreet3d start robot --at "416 Broadway, Nashville TN" """

import argparse
import functools
import html
import http.server
import json
import sys
import webbrowser
from pathlib import Path

from openstreet3d import api
from openstreet3d.street import open_street

PAGE = """<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{name}</title>
<link rel="icon" href="https://openstreet3d.org/favicon.ico">
<style>
body{{margin:0;font:16px/1.45 system-ui,sans-serif}}canvas:not(.chart){{position:fixed;inset:0;width:100%;height:100%}}
.panel{{position:fixed;left:20px;bottom:20px;max-width:420px;padding:18px 20px;border-radius:16px;background:#fff}}
button{{font:inherit;padding:8px 16px;border-radius:20px;border:1px solid;background:none}}
.chart{{position:fixed;left:20px;right:20px;top:20px;width:calc(100% - 40px);height:200px;border-radius:16px;background:#fff}}
.photo{{position:fixed;right:20px;top:20px;width:min(420px,42vw);border-radius:12px}}
</style>
<canvas data-at="{at}"></canvas>
<div class="panel"><b>{name}</b><br><output>Loading the street</output><div class="actions"></div></div>
<script type="module" src="index.js"></script>
"""


def main(argv=None):
    p = argparse.ArgumentParser(prog="openstreet3d", description="Open any US street in 3D.")
    sub = p.add_subparsers(dest="do", required=True)
    s = sub.add_parser("start", help="copy an example and point it at your street")
    s.add_argument("example")
    s.add_argument("--at", default="davis-square", help='an address, "lat,lon" or a block name')
    s.add_argument("--to", help="folder to make (default: the example's name)")
    s.add_argument("--no-open", action="store_true", help="only write the files")
    s.add_argument("--port", type=int, default=8000)
    s = sub.add_parser("get", help="save a street to a file")
    s.add_argument("at")
    s.add_argument("file", help="ends in .ply, .laz, .las, .npz or .obj")
    s.add_argument("--radius", type=float, default=80, help="metres, for streets that are opened by address")
    s = sub.add_parser("find", help="look up an address")
    s.add_argument("address")
    sub.add_parser("blocks", help="streets that are ready to open")
    s = sub.add_parser("layers", help="data layers in a city")
    s.add_argument("city")
    a = p.parse_args(argv)
    try:
        return globals()[f"do_{a.do}"](a)
    except (LookupError, ValueError, OSError) as e:
        print(e.args[0] if e.args else e, file=sys.stderr)
        return 1


def do_start(a):
    api.plain(a.example, "example name")
    all_examples = {e["id"]: e for e in api.get(f"{api.SITE}/examples/examples.json").json()}
    if a.example not in all_examples:
        raise LookupError(f"No example is called {a.example}. Try one of: {', '.join(all_examples)}")
    e = all_examples[a.example]
    block, lat, lon = api.place(a.at)
    at = api.plain(block["id"], "block id") if block else f"{lat:.6f},{lon:.6f}"
    if not e.get("any") and at != "davis-square":
        twin = f' For another street, try "{e["elsewhere"]}".' if e.get("elsewhere") else ""
        raise LookupError(f'"{e["name"]}" needs data from a street scan. Only davis-square has it today.{twin}')
    to = Path(a.to or a.example)
    if to.exists() and any(to.iterdir()):
        raise OSError(f"{to} already has files in it. Pick another folder with --to")
    code = api.get(f"{api.SITE}/examples/{a.example}/index.js").text
    to.mkdir(parents=True, exist_ok=True)
    (to / "index.js").write_text(code)
    (to / "index.html").write_text(PAGE.format(name=html.escape(str(e["name"])), at=html.escape(at)))
    print(f"Made {to}/index.html and {to}/index.js")
    if a.no_open:
        return 0
    here = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(to))
    with http.server.ThreadingHTTPServer(("127.0.0.1", a.port), here) as server:
        url = f"http://localhost:{a.port}"
        print(f"Running at {url}. Press Ctrl+C to stop.")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


def do_get(a):
    street = open_street(a.at, a.radius)
    street.save(a.file)
    print(f"{street}\nSaved {a.file}. {street.info['credit']}")
    return 0


def do_find(a):
    print(json.dumps(api.find(a.address), indent=1))
    return 0


def do_blocks(_):
    for b in api.blocks():
        print(f"{b['id']:22}{b['name']}, {b['city']}, {b['state']}")
    return 0


def do_layers(a):
    for k, v in api.layers(a.city).items():
        print(f"{k:14}{v['count']:>7,}  {v['about']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
