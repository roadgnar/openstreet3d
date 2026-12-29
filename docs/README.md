# Docs

Open a street, then build on it. Nothing here needs an account or a key.

## In a web page

Save this as `index.html` and open it.

```html
<canvas style="width:100%;height:100vh"></canvas>
<script type="module">
  import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js'

  const canvas = document.querySelector('canvas')
  const street = await openStreet(canvas, { at: '36.16105,-86.77755' })
  street.onClick(spot => console.log(spot))
</script>
```

`at` is a latitude and longitude anywhere in the US, or a block name such as `davis-square`.

What comes back:

| Name | What it does |
| --- | --- |
| `street.block` | The points: `xyz`, `rgb`, `kind`, plus `toLocal(lon, lat)` and `toLonLat(x, y)` |
| `street.grid` | The ground as a grid, with what is blocked. Made for robots and floods |
| `street.scene` | A three.js scene. Add anything you like to it |
| `street.onClick(f)` | Runs `f` with the spot that was clicked, in metres |
| `street.onFrame(f)` | Runs `f` on every frame, for things that move |
| `street.paint(f)` | Recolors every point |

You can also import `findPath` to plan a route, `openMap` to draw a whole city, and `THREE` for three.js itself.

## In Python

```sh
pip install "openstreet3d @ git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"
```

```python
import openstreet3d as os3d

street = os3d.open("416 Broadway, Nashville TN")
street.save("broadway.ply")     # also .laz, .las, .npz, and .obj for the ground
```

The [Python guide](https://github.com/roadgnar/openstreet3d/tree/main/sdk) has the rest.

## Move an example to your street

In the browser, open any [example](/examples/) and press "Use another street". To get your own copy to edit, run this:

```sh
openstreet3d start flood --at "500 Bourbon St, New Orleans LA"
```

## Over plain web addresses

| Address | What you get |
| --- | --- |
| [`/v1/blocks.json`](https://openstreet3d.org/v1/blocks.json) | Streets that are ready to open |
| [`/v1/cities.json`](https://openstreet3d.org/v1/cities.json) | Every city and its status |
| [`/v1/cities/somerville.json`](https://openstreet3d.org/v1/cities/somerville.json) | The data layers in Somerville |
| [`/v1/cities/somerville/signs.geojson`](https://openstreet3d.org/v1/cities/somerville/signs.geojson) | One layer as GeoJSON. Drops straight into QGIS |
| [`/v1/find.json?q=`](https://openstreet3d.org/v1/find.json?q=416%20Broadway,%20Nashville%20TN) | Where a US address is |

Errors look like `{"error": {"code": "not_found", "message": "..."}}`, and the message says what to do next.

### Block files

Each block has a `.json` with the facts and a `.bin` with the points, 12 bytes each:

| Bytes | What |
| --- | --- |
| 0 to 5 | x, y, z in centimetres from the block's `origin`, as signed 16 bit numbers |
| 6 to 8 | Red, green, blue |
| 9 | How strongly the laser bounced back |
| 10 | What it is. 2 and 12 are ground |
| 11 | 1 if the color came from a photo |

Points are shuffled. Read the first tenth of the file and you get the whole street at a tenth of the detail.

## Where the data comes from

- **Street scans** are driven by Cyvl with LiDAR and cameras. Somerville is open today. Free under CC BY 4.0, credit "OpenStreet3D, built by Cyvl and contributors".
- **Everywhere else** the shape comes from US Geological Survey flights and the color from USDA aerial photos. Both are public domain. Some places have no open flight yet.

Flights see roofs and ground well. They do not see storefronts, signs or curbs, and walls are filled in between the roof and the ground. In a check on 54,477 matching road points in Davis Square, our street scan and the federal survey agreed on road height to within about 6 cm for 80 percent of points, after lining the two up.

Street data is a snapshot, so check it on site before you build or dig anything real.
