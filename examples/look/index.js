// Open a real street and look around.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { spin: true, distance: 95, pitch: .42, yaw: 2.6 });

const { count, info } = street.block;
document.querySelector('output').textContent = `${count.toLocaleString()} measured points, scanned ${info.captured}`;
