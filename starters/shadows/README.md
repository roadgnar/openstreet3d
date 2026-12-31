# Sun and shadows on Elm Street

Pick a day and drag the time slider. It works out where the sun is over Somerville, casts shadows from the buildings and trees onto the street, and says how much of the sidewalk is in the sun.

![Building shadows across Elm Street at 5:30 pm in June](../pictures/shadows.jpg)

## Run it

From the top of the repo:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/starters/shadows/. The first load is about 12 MB.

## How it works

- `sunAt(date)` gives the sun's height and compass direction from the usual astronomy formulas, good to about a degree.
- The model's x axis points 333.6° from north. That was found by lining up the model's street trees with the city's tree map.
- It draws the street from the sun's point of view and records how far away everything is. A spot on the ground is in shadow when something is between it and the sun.

The street's own lighting is a late afternoon in November, painted in. The shadows here go on top of it, so you can still see faint afternoon shade underneath. Leaves count as solid, so tree shadows are a little too dark.

## Make it yours

- Find the hour when the most sidewalk is in the sun on the shortest day of the year.
- Mark the best spot for a café table or a solar panel.
- Average the sunshine over a whole year.

Data: OpenStreet3D, built by Cyvl and contributors, [CC BY-NC 4.0](../../LICENSE-DATA.md).
