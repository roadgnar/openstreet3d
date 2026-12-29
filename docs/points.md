# Point file format

Each block has two files: a `.json` with the facts and a `.bin` with the points.

Each point takes 12 bytes:

| Bytes | What |
| --- | --- |
| 0 to 5 | x, y, z in centimetres from `origin`, as signed 16 bit whole numbers, low byte first |
| 6 to 8 | Red, green, blue |
| 9 | How strongly the laser bounced back |
| 10 | What it is. 2 and 12 are ground |
| 11 | 1 if the color came from a photo |

## Read it in Python

```python
import numpy as np

raw = np.fromfile("davis-square.bin", "u1").reshape(-1, 12)
xyz = raw[:, :6].copy().view("<i2") / 100     # metres
rgb = raw[:, 6:9]
```

## Load only some of it

Points are shuffled, so the first tenth of the file is the whole street at a tenth of the detail. Ask for part of the file to load it faster:

```sh
curl -H "Range: bytes=0-2399999" -o small.bin https://openstreet3d.org/v1/blocks/davis-square.bin
```

That is 200,000 points. The browser library does this for you.
