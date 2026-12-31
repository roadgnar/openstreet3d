# Walk across Elm Street

A person walks down the sidewalk of Elm Street in Somerville, waits at the curb, crosses at the painted crosswalk and walks on. It uses the full 3D model of the street.

![A person crossing Elm Street at the crosswalk](../pictures/walk.jpg)

## Run it

From the top of the repo:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/starters/walk/. The first load is about 12 MB.

## How it works

- The crosswalk comes from `street.records`, the painted crosswalk that spans the road.
- `street.curb(x, side)` says where each curb is, so the walking line stays 1.4 m in from it.
- `findPath` plans the sidewalk parts around poles, trees and signs.
- `street.height(x, z)` keeps the feet on the ground, up and down the curb ramps.

## Make it yours

- Change `start` and `end` to walk somewhere else.
- Change `1.35` (metres per second) to make someone slower, like a person with a cane.
- Add a car that stops when someone is on the crosswalk.

Data: OpenStreet3D, built by Cyvl and contributors, [CC BY-NC 4.0](../../LICENSE-DATA.md).
