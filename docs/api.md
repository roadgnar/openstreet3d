# API overview

Plain web addresses. No key, no account, and it works from a web page on any domain.

```sh
curl "https://openstreet3d.org/v1/blocks.json"
```

| Address | What you get |
| --- | --- |
| [`/v1/index.json`](https://openstreet3d.org/v1/index.json) | A list of everything here |
| [`/v1/blocks.json`](https://openstreet3d.org/v1/blocks.json) | [Streets that are ready to open](api-blocks.md) |
| [`/v1/cities.json`](https://openstreet3d.org/v1/cities.json) | [Every city and its status](api-cities.md) |
| [`/v1/cities/somerville.json`](https://openstreet3d.org/v1/cities/somerville.json) | [A city's data layers](api-cities.md) |
| [`/v1/find.json?q=`](https://openstreet3d.org/v1/find.json?q=416%20Broadway,%20Nashville%20TN) | [Where an address is](api-find.md) |

## What stays the same

Addresses under `/v1` will not change or start needing a key. We may add fields, so ignore ones you do not know. A breaking change would go under `/v2`.
