# Find the street trees

Finds the trees in the LiDAR scan of Davis Square, Somerville, counts the ones along roads, and checks each against OpenStreetMap. Green pins are trees the map already has. Orange pins are trees the LiDAR found and the map is missing.

![Tree crowns in green with pins for trees on and missing from OpenStreetMap](../pictures/street-trees.jpg)

Neither source answers that alone: the LiDAR knows where tall things are but not what they are, and the map knows what is mapped but not what is missing.

## Run it

From the top of the repo:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/starters/street-trees/. It loads about 18 MB of points and makes one request to OpenStreetMap.

## How it works

1. **OpenStreetMap**, through the free Overpass service, with no key: building outlines, mapped trees (`natural=tree`) and roads in the block.
2. **LiDAR**, on a 1 metre grid: a crown has plenty of points 3.5 to 25 metres up, an open sidewalk under it, and no roof or building outline there. Each tree is the highest spot of its crown.
3. **Street trees** are within 12 metres of a road. A tree counts as mapped if a map tree is within 4 metres.

It is a rough count. A wide crown with two high spots can count as two trees, crowns that touch can count as one, and a tall awning or sign can count as a tree. Make `PEAK` bigger to merge more. If Overpass does not answer, it counts from the LiDAR alone and says so.

## Make it yours

- Compare with Somerville's own tree layer: https://openstreet3d.org/v1/cities/somerville/trees.geojson
- Measure each crown's height and width from `top` and the crown cells.
- Write the missing trees out as GeoJSON with `block.toLonLat(x, y)`, to check and add to the map by hand.

Data: OpenStreet3D, built by Cyvl and contributors, [CC BY-NC 4.0](../../LICENSE-DATA.md). Trees, buildings and roads: [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/).
