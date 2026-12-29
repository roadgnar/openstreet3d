# Coverage and sources

There are two kinds of street here, and they are good at different things.

| | Street scan | Aerial |
| --- | --- | --- |
| Where | Davis Square today, more to come | Most US streets |
| Who made it | Cyvl, driving with LiDAR and cameras | US Geological Survey flights, with USDA aerial photos for color |
| Good for | Storefronts, trees, curbs, signs, paint | Roofs, ground, tree cover, building heights |
| Weak spots | Backs of buildings, behind parked cars | Fronts of buildings, anything under trees or roofs |
| License | CC BY 4.0 | Public domain |

## What is filled in

- On aerial streets, the walls between a roof and the ground are drawn in, not measured.
- In Davis Square, roofs and some hidden ground come from the federal survey, because a car cannot see them.

The `source` field on every block says which is which.

- Only some points in Davis Square were seen by a camera. The rest take their color from points next to them. The last byte of each [point](points.md) tells you which.

## Where aerial does not work

Some places have no open federal scan yet, and opening them gives you an error that says so. Miami's Wynwood, Raleigh and Durham are examples we found. Flights also have different dates, so a new building may be missing. The year is in `captured`.
