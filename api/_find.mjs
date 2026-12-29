// Turns a US address into a location with the US Census Bureau's public address search.
import { supported } from './_asked.mjs';
export async function lookup(q) {
  const u = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=${encodeURIComponent(q)}`;
  const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw Error(r.status);
  return (await r.json()).result.addressMatches.slice(0, 5).map(m => {
    const { x, y } = m.coordinates, a = m.addressComponents ?? {}, where = { city: a.city, state: a.state, lat: +y.toFixed(6), lon: +x.toFixed(6) };
    return { street: [a.preDirection, a.preType, a.streetName, a.suffixType, a.suffixDirection].filter(Boolean).join(' '), hit: { address: m.matchedAddress, ...where, at: `${y.toFixed(5)},${x.toFixed(5)}`, supported: supported(where) } };
  });
}
export const NO_MATCH = 'No match. Use a street number, a street, a city and a state.';
