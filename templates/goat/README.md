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

The street is a full 3D model of Elm Street in Somerville, MA, built from Cyvl's scan. The duck boat is drawn in `main.js`, all in code with no image files: an amphibious WWII-style truck turned tour boat, with a lofted boat hull that sweeps up into a ribbed bow ramp, a push bar in hazard stripes, six big truck wheels tucked under the hull, headlights, mirrors on stalks, a windshield cab with a dash and wheel, bench seats either side of an aisle, a striped canopy on posts over open sides, rails, a boarding ladder, a life ring, a propeller and rudder. It wears a livery of its own: sunny yellow, a teal swoosh, PARADE and a big 1, painted on a canvas with a little wear. Bunting, fluttering streamers, balloons, a pennant and confetti on the deck dress it for the parade. The people are rigged, animated 3D figures: a few hundred fans in groups of friends and families along both curbs, thickest at the front, plus riders on the benches and at the rails and the hero on the foredeck holding up a gold cup. They chat, fold their arms or talk on the phone until the boat comes, then turn to watch it and go wild: cheering, jumping, clapping, dancing, filming, waving foam fingers and holding up signs. Some wear beanies with pom-poms, ball caps, scarves or sunglasses; a few children stand at the front, and some ride on a parent's shoulders.

The people come from `assets/` next to this file (2.4 MB, loaded once). A copy made with the curl line above has no `assets/` folder, so it loads them from openstreet3d.org instead. To keep your own copy, also fetch `assets/{people.glb,LICENSE.txt}`.

How the crowd stays smooth: every move plays once on a shared skeleton, and many fans are bound to it; a fan changes move by changing skeleton. Bones that keep still in a move are set once, not every frame. Each person is two meshes: the body, and everything else (hair, eyes, brows, hat, scarf, sunglasses, what they hold) merged into one mesh with per-point colours and one shared material. Soft round shadows under everyone's feet are one more mesh.

The models have no texture coordinates, so clothes are painted onto the body in a shader by where each point sits at rest: jerseys with block numbers and trim, tees, stripes, jackets, jeans or shorts, sneakers. The cloth stands a little off a smoothed copy of the body, so it hangs loose instead of looking painted on. Heights and builds vary, skin tones go evenly through ten from light to deep, and the crowd is seeded, so it looks the same every time.

**Walk the street.** You start as a fan at the curb, at eye height, looking back up Elm Street as the boat comes toward you. <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys walk the way you look, drag to look around, <kbd>Shift</kbd> walks faster. The buildings, the other fans and the boat keep you out, and the boat nudges you aside as it passes. The FANS counter counts the fans the boat has reached.

**Walk around on the boat.** The one button, RIDE THE BOAT, stands you at the back of the deck at eye height, looking forward over the riders to the hero, and you ride along as the boat rolls. <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys walk the way you look, drag to look around, <kbd>Shift</kbd> walks faster. On a phone, a stick in the corner walks and a drag looks. You stay on the deck: the hull, the dash, the benches, the riders and the hero all keep you out. Press WALK THE STREET to hop off at the curb just ahead of it. Change `EYE` for eye height, and `walk` in `duckBoat()` for where you can go.

The page chrome follows the OpenStreet3D design system: the logo, Instrument Sans, a glass FANS counter and hint, and one blue gel button. Its tokens are copied at the top of `style.css`, unchanged. The cheer captions are part of the game, flat white blocks with a red underline like a TV sports broadcast: change `--navy` and `--red` at the bottom of `style.css`.

**Change this first:** `HERO`, `CHEERS`, `SPEED` and `FANS` at the top of `main.js`. `PAINT` repaints the boat. `TONES`, `JERSEYS`, `JERSEY_SHARE`, `SHIRTS`, `PANTS`, `SHOES`, `HAIR` and `KNITS` set how the crowd looks, and `SIGNS` what their signs say. The jerseys are plain navy, red, white and silver with block numbers: no team names, logos or stripes.

## Credits

- **Elm Street 3D model:** OpenStreet3D, built by Cyvl and contributors. CC BY-NC 4.0.
- **People and their moves:** [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) and [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) by Quaternius, CC0 1.0 (public domain). Trimmed for the web; see `assets/LICENSE.txt`. Clothes, hats, scarves, signs and foam fingers are drawn in code.

Every figure is a generic CC0 model. Nobody's real face or likeness is modelled, the hero wears a plain navy jersey with a block number and no team name, and the cup is a plain gold cup.

**Parody.** Not affiliated with or endorsed by anyone named. Keep it that way: no team logos, wordmarks, uniforms or photos of real people.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".
