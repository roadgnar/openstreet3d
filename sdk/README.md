# openstreet3d for Python

Open almost any US street in 3D and get plain arrays back. No account and no key.

```sh
pip install "openstreet3d @ git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"
```

```python
import openstreet3d as os3d

street = os3d.open("416 Broadway, Nashville TN")   # an address, "lat,lon" or a block name
street.xyz                                         # metres: x east, y north, z up
street.rgb, street.kind, street.info               # color, what each point is, where it came from

street.save("broadway.ply")                        # also .laz, .las and .npz
street.save("ground.obj")                          # the ground as a mesh, for simulators and games
street.section((-10, 0), (10, 0))                  # a slice across the street
street.ground(cell=0.25).at(3, 4)                  # ground height at a spot

os3d.layers("somerville")                          # what data a city has
os3d.layer("somerville", "ramps")                  # one layer, as a list of dicts
```

## Start from an example

This copies an example, points it at your street and opens it in your browser.

```sh
openstreet3d start robot --at "416 Broadway, Nashville TN"
```

## Street photos

In Somerville you can also match every photo to the LiDAR, then measure between two pixels.

```sh
pip install "openstreet3d[photos] @ git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"
```

```python
scan = os3d.scan("somerville")
photo = scan.nearest_frame(-71.0995, 42.3876)
photo.show(overlay=photo.points_in_view())
```

The first use downloads LiDAR tiles of about 300 MB each and keeps them in `~/.cache/openstreet3d`.

## Good to know

- Streets opened by address come from US Geological Survey flights. Roofs and ground are good. Storefronts, signs and curbs need a street scan.
- Block names such as `davis-square` are listed by `openstreet3d blocks`.
- This package is Apache 2.0. The photo tools began as Cyvl's `cyvl-spatial-sdk`. See [NOTICE](https://github.com/roadgnar/openstreet3d/blob/main/sdk/NOTICE).
