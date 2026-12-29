# Rain and flooding

See where water would collect on a real street.

## Run it

Open [Make it rain](https://openstreet3d.org/examples/flood/), or read [the code](https://openstreet3d.org/examples/flood/index.js). It pours rain on the ground grid, then moves water to lower neighbours until it settles.

## Use the ground yourself

```python
import openstreet3d as os3d

ground = os3d.open("416 Broadway, Nashville TN").ground(cell=1)
ground.z            # heights in metres, NaN where nothing was measured
ground.at(3, 4)     # height 3 m east and 4 m north of the middle
```

## Know the limits

- This is a sketch, not a drainage study. It leaves out storm drains, pipes and soil.
- Walls and fences can be missing, so water may pass where it would not in real life.
- Somerville has storm drain locations in the [`drains` layer](layers.md).
