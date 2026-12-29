# Move an example to your street

Every example starts in Davis Square. Seven of the nine run on any US street with an open federal scan.

## In the browser

Open an [example](https://openstreet3d.org/examples/), press "Use another street" and type an address. The link in your address bar now points at your street, so you can share it.

## As your own copy

```sh
pip install "openstreet3d @ git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"
openstreet3d start flood --at "500 Bourbon St, New Orleans LA"
```

This makes a `flood` folder with two files, then opens it in your browser. Edit `index.js` and reload.

## With your agent

On any example page, press "Use another street" and copy the prompt. It tells your agent which files to read and what to change.

## Which examples move

| Example | Any US street | Why |
| --- | --- | --- |
| `robot` `flood` `antenna` `drive` `section` `measure` `look` | Yes | They only need shape |
| `ramps` `repairs` | Somerville only | They need data from a street scan |

To use `ramps` or `repairs` elsewhere, load your city's own open data in the same shape. The fields are listed in [Layers and fields](layers.md).
