# Street design and CAD

Cut a cross section or take the ground into your design tools.

## Cut a section in the browser

Open [Cut a section for CAD](https://openstreet3d.org/examples/section/), click both sides of the street, and press "Save as DXF". AutoCAD and Civil 3D open DXF files. Units are metres.

## Cut a section in Python

```python
import openstreet3d as os3d

street = os3d.open("davis-square")
line = street.section((-14, 12), (16, -10), width=0.6)
line[:5]        # distance along the cut, height
```

Know the place but not the metres? Convert it first.

```python
x, y = street.to_local(-71.1224, 42.3967)     # longitude, latitude
```

## Which file for which tool

| Tool | Save as |
| --- | --- |
| Civil 3D, Recap, QGIS | `.laz` or `.las` |
| Blender, CloudCompare, MeshLab | `.ply` |
| Rhino, SketchUp, game engines | `.obj` (ground surface) |
| Your own code | `.npz` |

Files use metres from the middle of the block, not a state plane system. The middle is in `street.info["origin"]` as longitude and latitude, and its height is in `street.info["ground_elevation"]` where we have it.
