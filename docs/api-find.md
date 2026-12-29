# Find an address

Turns a US address into a latitude and longitude.

```sh
curl "https://openstreet3d.org/v1/find.json?q=416+Broadway+Nashville+TN"
```

```json
{
  "query": "416 Broadway Nashville TN",
  "results": [
    { "address": "416 BROADWAY, NASHVILLE, TN, 37203", "lat": 36.160786, "lon": -86.777887, "at": "36.16079,-86.77789" }
  ],
  "source": "US Census Bureau"
}
```

Pass `at` straight to `openStreet`, or to `os3d.open` in Python. Python also takes the address itself.

Use a street number, street, city and state. Place names like "Times Square" do not work. We pass the address to the US Census Bureau and do not save it in a database.
