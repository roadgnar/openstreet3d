# Cities and layers

```sh
curl "https://openstreet3d.org/v1/cities.json"
curl "https://openstreet3d.org/v1/cities/somerville.json"
curl "https://openstreet3d.org/v1/cities/somerville/signs.geojson"
```

## City status

| Status | What it means |
| --- | --- |
| `open` | Street data you can download now |
| `planned` | On our list for street scans |
| `coming_soon` | Not scanned yet. The `vote` link moves it up |

## Layers

A city's file lists each layer with a `count`, a line `about` it, its size in `bytes` and its `url`. Each layer is one GeoJSON file in longitude and latitude, so it opens in QGIS, geopandas, Mapbox and most map tools.

Every field is listed in [Layers and fields](layers.md).
