# Command line

Comes with the Python package.

```sh
pip install "openstreet3d @ git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"
```

| Command | What it does |
| --- | --- |
| `openstreet3d start robot --at "ADDRESS"` | Copies an example, points it at your street and opens it |
| `openstreet3d get "ADDRESS" street.ply` | Saves a street to a file |
| `openstreet3d find "ADDRESS"` | Looks up an address |
| `openstreet3d blocks` | Lists streets that are ready to open |
| `openstreet3d layers somerville` | Lists a city's data |

## Useful options

- `--to my-folder` picks the folder that `start` makes.
- `--no-open` writes the files without starting a server.
- `--radius 120` loads a wider area with `get`. The default is 80 metres.

`get` picks the file type from the name: `.ply`, `.laz`, `.las`, `.npz`, or `.obj` for the ground.
