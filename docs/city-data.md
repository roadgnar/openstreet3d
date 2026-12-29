# Work with city data

Somerville has 12 open layers: road condition, curb ramps, signs, trees and more. Each is one GeoJSON file.

## Open a layer in QGIS

Choose Layer, Add Layer, Add Vector Layer, and paste a layer's address:

```text
https://openstreet3d.org/v1/cities/somerville/pavement.geojson
```

## Find ramps to fix

```python
import openstreet3d as os3d

ramps = os3d.layer("somerville", "ramps")
to_fix = [r for r in ramps if r["warning_dots"] == "No"]
print(len(to_fix), "of", len(ramps))
print(to_fix[0]["photo"])        # the street photo it was found in
```

## Rank streets for repair

```python
roads = os3d.layer("somerville", "pavement")
worst = sorted(roads, key=lambda r: r["score"])[:10]
for r in worst:
    print(r["score"], r["street"])
```

A score of 100 is a road in perfect shape, and 0 has failed. Scores follow the pavement condition index (PCI) that road engineers use.

## Know the limits

Most layers cover part of the city, so do not use them as a full count. Computer vision found these items, and it misses some. Coverage for each is in [Layers and fields](layers.md).
