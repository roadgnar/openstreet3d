# Block format, version 0.1 (draft)

One block is one `block.json` file. It says what is on the street, where it is, and how we know. It may change before 1.0, and feedback is welcome.

`python3 kit/os3d.py check` enforces everything marked required here.

## The block

| Field | Required | Meaning |
|---|---|---|
| `spec` | yes | `"0.1"` |
| `id` | yes | Same as the folder name, like `hollywood-blvd` |
| `name` | yes | What people call it |
| `city` | yes | State and city, like `ca/los-angeles` |
| `status` | yes | `draft`, `review` or `live` |
| `origin` | yes | `[longitude, latitude]` in WGS84, near the middle of the block |
| `attribution` | yes | The credit line |
| `sources` | yes | List of sources |
| `elements` | yes | List of things on the street |

A `draft` may have empty lists. `review` and `live` need at least one source and one element.

## Coordinates

Everything is in **metres from `origin`**: `[east, north]`, or `[east, north, up]` for a point. Up is 0 at the ground at the origin.

## Sources

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Short name that elements point to |
| `title` | yes | What it is |
| `url` | yes | Where to get it |
| `date` | yes | When it was captured or published, `YYYY-MM-DD` |
| `license` | yes | Its terms, like `CC-BY-NC-4.0`, `ODbL-1.0` or `public-domain` |

## Elements

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique in the block |
| `kind` | yes | `building`, `road`, `sidewalk`, `marking`, `sign`, `signal`, `light`, `tree`, `furniture`, `utility` or `other` |
| `polygon`, `line` or `point` | exactly one | The shape |
| `height` | buildings | Metres from its base to its top |
| `basis` | yes | `measured` from a scan or survey, `traced` from a photo or map, or `inferred` |
| `source` | yes | The `id` of a source |
| `props` | no | Anything else, like `storeys`, `material` or a `mutcd` sign code |

## Working with other formats

This format is for facts people can read, check and edit. It does not replace scan or scene formats. Put LiDAR in LAZ or COPC and finished scenes in glTF or 3D Tiles, host them, and link to them from `sources`.
