# 3D street model

`src/` is the browser library behind the [examples](https://openstreet3d.org/examples/). `npm ci && npm run build` writes `lib/model.js`. The street itself is in `data/models/elm-street/`.

How to use it: [docs.openstreet3d.org/model](https://docs.openstreet3d.org/model)

## Other streets

`openModel(canvas, { name: 'my-street' })` opens a street in `v1/models/`, and `openModel(canvas, { url: 'https://example.org/my-street/model/' })` opens one from anywhere. Both work for any street whose folder has the standard files: the ones in `FILES` at the top of `src/index.js`, a `block.json` with the street's own numbers, and the sky picture it names. Phones read `near_s.webp` in place of `near.webp`. The street may slope: `height(x, z)` includes the slope and `grade(x, z)` gives the slope alone. `records` is empty when nobody has rated the street.

Elm Street is older and has its own file names. All of that is in `src/elm-street.js`.

## Credits

- [three.js](https://threejs.org), MIT License, Copyright 2010-2026 Three.js Authors
- Tree shapes, leaves and bark: [ez-tree](https://github.com/dgreenheck/ez-tree), MIT License, Copyright (c) 2024 Daniel Greenheck. The full text is in [ez-tree-LICENSE.txt](ez-tree-LICENSE.txt)
- Brick, stone, wood and asphalt surfaces: free CC0 material scans

Trees stand where the real ones do. Their shapes are stock models.
