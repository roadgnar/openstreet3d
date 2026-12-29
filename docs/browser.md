# Browser library

One file, no build step. It includes [three.js](https://threejs.org).

```js
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js'
```

## openStreet(canvas, options)

Opens a street and draws it. Returns a promise.

| Option | Default | What it does |
| --- | --- | --- |
| `at` | `davis-square` | Block name or `"lat,lon"`. Also read from `?at=` in the page address, or `data-at` on the canvas |
| `radius` | `80` | Metres to load around coordinates |
| `max` | 1.5 million | Most points to draw. 600,000 on phones |
| `spin` | `false` | Turn slowly |
| `distance` `pitch` `yaw` | | Where the camera starts |
| `ceiling` | none | Hide anything above this height, in metres. Handy for seeing under trees |
| `controls` | `true` | Drag and zoom |
| `onProgress` | | Called with 0 to 1 while loading |

What you get back:

| Name | What it does |
| --- | --- |
| `scene` `camera` `renderer` `THREE` | The three.js parts. Add anything you like |
| `block` | The points. See below |
| `grid(cell)` | The ground as a grid. See below |
| `onClick(f)` | Runs `f(spot)` with the clicked spot, in metres |
| `onFrame(f)` | Runs `f(seconds)` on every frame |
| `paint(f)` | Recolors points. `f(i, x, y, z)` returns `[r, g, b]`, or nothing to keep the color |
| `close()` | Stops drawing and frees memory |

## block

| Name | What it is |
| --- | --- |
| `xyz` `rgb` `kind` | The points, as flat arrays |
| `count` `info` | How many points, and where they came from |
| `toLocal(lon, lat)` | Longitude and latitude to `[x, y]` in metres |
| `toLonLat(x, y)` | The other way |
| `toPLY()` | The points as a file |

## grid

| Name | What it is |
| --- | --- |
| `ground` | Height of the ground in each cell |
| `blocked` | 1 where something is in the way |
| `height(x, y)` | Ground height at a spot |
| `at(x, y)` | Which cell a spot is in, or -1 if outside |

## Other functions

- `loadBlock(at, { radius, max })` gets the points without drawing them.
- `findPath(grid, from, to, { clearance, climb })` plans a route.
- `openMap(canvas, { center: [lon, lat], distance })` gives you an empty sky and ground for data that covers a whole city.

## Units

Metres everywhere. x is east, y is north, z is up. The middle of the block is `0, 0`.
