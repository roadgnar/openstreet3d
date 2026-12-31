# GOAT parade

A duck boat parade rolls down Elm Street, a real street in full 3D, and the crowd loses it. A parody.

**Data:** Mesh: Elm Street in Somerville, MA as a full 3D model, through lib/model.js. **Change this first:** main.js: HERO, CHEERS, SPEED and FANS. **Assets:** CC0 people by Quaternius, in `assets/`.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/goat/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/goat/{index.html,main.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/goat my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

The street is a full 3D model of Elm Street in Somerville, MA, built from Cyvl's scan. The duck boat (a boat hull on six wheels, with a canopy, rails and riders), the confetti and the streamers are drawn in `main.js`. The people are rigged, animated 3D figures: a few hundred fans three deep on both curbs, cheering, waving, dancing and holding up phones, plus a dozen riders on the boat and the hero at the bow holding up a gold cup.

The people come from `assets/` next to this file (2.8 MB, loaded once). A copy made with the curl line above has no `assets/` folder, so it loads them from openstreet3d.org instead. To keep your own copy, also fetch `assets/{people.glb,man_light.jpg,woman_light.jpg,man_normal.jpg,woman_normal.jpg,eye.jpg,LICENSE.txt}`.

How the crowd stays smooth: every move plays once on a shared skeleton, and many fans are bound to it. Clothes are painted onto the body by height in a shader, so jerseys, block numbers, trouser colours, sleeve length and skin tone vary without extra models. Skin tones go evenly from light to deep, and the crowd is seeded, so it looks the same every time.

**Watch it three ways:** Ride along (the default: the camera rides ahead of the boat), Fly around (<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> to move, <kbd>E</kbd> <kbd>Q</kbd> up and down, drag to look, <kbd>Shift</kbd> faster, the same keys as the drone template), or Jump on the boat to stand on the deck behind the hero. Any fly key switches to flying; <kbd>R</kbd> rides along again. The parade keeps going either way.

**Change this first:** `HERO`, `CHEERS`, `SPEED` and `FANS` at the top of `main.js`. `TONES`, `JERSEYS`, `JERSEY_SHARE`, `SHIRTS`, `PANTS` and `HAIR` set how the crowd looks. The jerseys are plain navy, red, white and silver with block numbers: no team names, logos or stripes.

## Credits

- **Elm Street 3D model:** OpenStreet3D, built by Cyvl and contributors. CC BY-NC 4.0.
- **People and their moves:** [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) and [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) by Quaternius, CC0 1.0 (public domain). Trimmed for the web; see `assets/LICENSE.txt`.

Every figure is a generic CC0 model. Nobody's real face or likeness is modelled, the hero wears a plain navy jersey with a block number and no team name, and the cup is a plain gold cup.

**Parody.** Not affiliated with or endorsed by anyone named. Keep it that way: no team logos, wordmarks, uniforms or photos of real people.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".
