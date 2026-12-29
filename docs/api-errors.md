# Errors and limits

Address search errors come back as JSON and say what to do next.

```json
{ "error": { "code": "not_found", "message": "No match. Use a street number, a street, a city and a state." } }
```

| Status | Code | What to do |
| --- | --- | --- |
| 400 | `missing_address` | Add `?q=` and an address |
| 404 | `not_found` | Check the spelling, or use coordinates |
| 502 | `search_down` | The Census search is not answering. Wait a minute |

Data files that do not exist return a normal 404 page. Check `blocks.json` or a city's file for the right address.

## Limits

There is no fixed limit today. Please keep a copy of files you use often instead of downloading them on every run. The Python package does this for blocks.

If you plan to use a lot, [tell us what you are building](https://github.com/roadgnar/openstreet3d/issues/new/choose) so we can keep it fast for you.
