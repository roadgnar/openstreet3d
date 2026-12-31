# Starters

Small apps to run on your own computer and make your own. No key, no account, nothing to install.

```sh
git clone https://github.com/roadgnar/openstreet3d && cd openstreet3d
python3 -m http.server 8000
```

| Open | What it does |
| --- | --- |
| http://localhost:8000/starters/walk/ | A person walks down the sidewalk and crosses at the crosswalk |
| http://localhost:8000/starters/drop-box/ | Drop a delivery box and watch it settle on the real ground |
| http://localhost:8000/starters/shadows/ | The sun's shadows on the street for any time of day |
| http://localhost:8000/starters/heights/ | LiDAR points colored by height. Click two to measure |
| http://localhost:8000/starters/street-trees/ | Find the street trees and see which are missing from OpenStreetMap |

The first three use the 3D model of Elm Street, Somerville. The last two use the LiDAR scan of Davis Square next to it. Each folder's README says how it works and what to try next. Coding agents: read [AGENTS.md](AGENTS.md).
