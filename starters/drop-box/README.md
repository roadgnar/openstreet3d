# Drop a delivery box

Click Elm Street to drop a cardboard box from 5 metres. It falls, tumbles, bounces and settles on the real ground. Drop one on the edge of a curb and it lands tilted.

![Three boxes dropped on Elm Street, two tilted on the curb](../pictures/drop-box.jpg)

## Run it

From the top of the repo:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/starters/drop-box/. The first load is about 12 MB.

## How it works

- Gravity pulls the box down every frame.
- When any of its 8 corners goes below `street.height(x, z)`, the box is pushed back up and bounces with a third of its speed.
- When it has almost stopped, it lies flat on a slope fitted through the ground under its four bottom corners, resting on the highest one.

This is simple physics on purpose: no physics library, about 60 lines.

## Make it yours

- Change `size` for a bigger parcel, or `5` for the drop height.
- Make a drone deliver it to a doorstep: `street.wall(x, side)` says where the building fronts are.
- Count how many boxes land on the road, not the sidewalk.

Data: OpenStreet3D, built by Cyvl and contributors, [CC BY-NC 4.0](../../LICENSE-DATA.md).
