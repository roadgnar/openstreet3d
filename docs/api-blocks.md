# Blocks

A block is one stretch of street, saved as a 3D scan.

```sh
curl "https://openstreet3d.org/v1/blocks.json"
```

| Field | What it is |
| --- | --- |
| `id` | The name you pass to `at` |
| `name` `city` `state` | Where it is |
| `kind` | `street` for a scan from the ground, `aerial` for one from a plane |
| `captured` | When it was scanned |
| `origin` | Longitude and latitude of the middle |
| `points` | How many points |
| `source` `license` | Where it came from and how you can use it |
| `info` `data` | Links to the facts file and the [point file](points.md) |
| `open` | See it in your browser |

## Any other street

Blocks are a head start, not a limit. The browser library and the Python package build any other street straight from the federal LiDAR archive, with no server of ours in between.
