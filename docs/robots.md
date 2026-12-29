# Robots and simulation

Use a real street to plan routes, test sensors or build a training ground.

## Plan a route

`grid()` gives you the ground and everything in the way. `findPath()` finds the easiest way across it.

```js
import { openStreet, findPath } from 'https://openstreet3d.org/lib/openstreet3d.js'

const street = await openStreet(document.querySelector('canvas'))
const path = findPath(street.grid(), [-6, 4], [11, -7], {
  clearance: 0.45,   // metres to keep from anything solid
  climb: 30          // higher means it works harder to avoid curbs
})
```

`path` is a list of `[x, y, z]` in metres, or `null` if there is no way through. If the exact spot is out of reach, the path stops as close as it can get. See it run in [Send a delivery robot](https://openstreet3d.org/examples/robot/).

## Take the ground into a simulator

```python
import openstreet3d as os3d

street = os3d.open("davis-square")
street.save("ground.obj", cell=0.25)     # a mesh of the ground, in metres
street.save("street.ply")                # every point, for sensor tests
```

The `.obj` is the ground only, with z up. Load it as a fixed collision mesh in your simulator.

## Know the limits

- Parked cars and people were there on the day of the scan. They show up as obstacles.
- Streets opened by address have no curbs or poles, because they come from planes.
- There is no lane map yet. [Tell us](https://github.com/roadgnar/openstreet3d/issues/new/choose) if you need one.
