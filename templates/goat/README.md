# G.O.A.T. Simulator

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

The street is a full 3D model of Elm Street in Somerville, MA, built from Cyvl's scan. The duck boat is drawn in `main.js`, all in code with no image files: an amphibious WWII-style truck turned tour boat, with a lofted boat hull that sweeps up into a ribbed bow ramp, a push bar in hazard stripes, six big truck wheels tucked under the hull, headlights, mirrors on stalks, a windshield cab with a dash and wheel, bench seats either side of an aisle, a striped canopy on posts over open sides, rails, a boarding ladder, a life ring, a propeller and rudder. It wears a livery of its own: sunny yellow, a teal swoosh, PARADE and a big 1, painted on a canvas with a little wear. Bunting, fluttering streamers, balloons, a pennant and confetti on the deck dress it for the parade. The people are rigged, animated 3D figures: a few hundred fans three deep on both curbs, cheering, waving, dancing and holding up phones, plus riders waving from between the benches and the hero on the foredeck holding up a gold cup.

The people come from `assets/` next to this file (2.8 MB, loaded once). A copy made with the curl line above has no `assets/` folder, so it loads them from openstreet3d.org instead. To keep your own copy, also fetch `assets/{people.glb,man_light.jpg,woman_light.jpg,man_normal.jpg,woman_normal.jpg,eye.jpg,LICENSE.txt}`.

How the crowd stays smooth: every move plays once on a shared skeleton, and many fans are bound to it. Clothes are painted onto the body by height in a shader, so jerseys, block numbers, trouser colours, sleeve length and skin tone vary without extra models. Skin tones go evenly from light to deep, and the crowd is seeded, so it looks the same every time.

**Fly above it.** You start high over the route looking down at the parade. <kbd>↑</kbd> <kbd>↓</kbd> fly forward and back, <kbd>←</kbd> <kbd>→</kbd> turn (W A S D work too), <kbd>E</kbd> <kbd>Q</kbd> or Page Up and Page Down change height, drag to look, <kbd>Shift</kbd> goes faster. The FANS counter counts the fans the boat has reached.

**Walk around on the boat.** The one button, RIDE THE BOAT, stands you at the back of the deck at eye height, looking forward over the riders to the hero, and you ride along as the boat rolls. <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys walk the way you look, drag to look around, <kbd>Shift</kbd> walks faster. On a phone, a stick in the corner walks and a drag looks. You stay on the deck: the hull, the dash, the benches, the riders and the hero all keep you out. Press FLY ABOVE to take off again. Change `EYE` for eye height, and `walk` in `duckBoat()` for where you can go.

The on-screen graphics are styled like a TV sports broadcast: a flat navy score bug with a red bar, one square red button, flat cheer captions. Change `--navy` and `--red` at the bottom of `style.css`.

**Change this first:** `HERO`, `CHEERS`, `SPEED` and `FANS` at the top of `main.js`. `PAINT` repaints the boat. `TONES`, `JERSEYS`, `JERSEY_SHARE`, `SHIRTS`, `PANTS` and `HAIR` set how the crowd looks. The jerseys are plain navy, red, white and silver with block numbers: no team names, logos or stripes.

## Credits

- **Elm Street 3D model:** OpenStreet3D, built by Cyvl and contributors. CC BY-NC 4.0.
- **People and their moves:** [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) and [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) by Quaternius, CC0 1.0 (public domain). Trimmed for the web; see `assets/LICENSE.txt`.

Every figure is a generic CC0 model. Nobody's real face or likeness is modelled, the hero wears a plain navy jersey with a block number and no team name, and the cup is a plain gold cup.

**Parody.** Not affiliated with or endorsed by anyone named. Keep it that way: no team logos, wordmarks, uniforms or photos of real people.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".
