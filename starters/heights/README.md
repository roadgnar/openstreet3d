# Color LiDAR by height

Opens the LiDAR scan of Davis Square, Somerville, and colors every point by how high it is above the ground: blue on the ground, then green, yellow, and red at 15 metres and up. Click two points to measure between them.

![Davis Square LiDAR colored by height, with a measurement between two points](../pictures/heights.jpg)

## Run it

From the top of the repo:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/starters/heights/. It loads up to 1.5 million points, about 18 MB.

## How it works

- `openStreet` loads the block's `.bin` point file (listed in https://openstreet3d.org/v1/blocks.json) and draws it.
- `street.grid().height(x, y)` gives the ground under any spot, so height above the ground is `z` minus that.
- `street.paint` recolors each point.
- `street.onClick` gives the clicked point, in metres. x is east, y is north, z is up.

## Make it yours

- Open another block: change `at: 'davis-square'` to any id from `blocks.json`, or to `"lat,lon"` for any US street.
- Change `TOP` to see low things better, like curbs and benches.
- Color by the `kind` of each point instead (`block.kind`): 2 and 12 are ground, 6 and 16 are roofs.

Data: OpenStreet3D, built by Cyvl and contributors, [CC BY-NC 4.0](../../LICENSE-DATA.md).
