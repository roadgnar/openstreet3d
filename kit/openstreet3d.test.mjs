// node --test kit/openstreet3d.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { atFromAddress } from '../lib/openstreet3d.js';

test('a block name or coordinates is read from the address, #at= before ?at=', () => {
  assert.equal(atFromAddress({ hash: '#at=davis-square' }), 'davis-square');
  assert.equal(atFromAddress({ search: '?at=elm-street-2' }), 'elm-street-2');
  assert.equal(atFromAddress({ hash: '#at=42.39519,-71.12185' }), '42.39519,-71.12185');
  assert.equal(atFromAddress({ search: '?at=42.39519%2C-71.12185' }), '42.39519,-71.12185');
  assert.equal(atFromAddress({ hash: '#x=1&at=union-square', search: '?at=davis-square' }), 'union-square');
  assert.equal(atFromAddress({ hash: '#at=-90,180' }), '-90,180');
});

test('anything else in the address is skipped', () => {
  for (const at of ['https://example.com/a.json', 'http://example.com/a.json', '//example.com/a.json', 'HTTPS://example.com', 'data:,x',
    '../secret', 'a/b', 'Davis-Square', 'davis square', 'davis_square', '91,0', '0,181', '-90.5,0', '1e3,0', 'NaN,0', 'Infinity,0', '42.3', '42,-71,5', '', ' '])
    assert.equal(atFromAddress({ hash: `#at=${encodeURIComponent(at)}` }), null, at);
  assert.equal(atFromAddress({}), null);
  assert.equal(atFromAddress({ hash: '#', search: '?' }), null);
});

test('a skipped #at= falls back to a good ?at=', () => {
  assert.equal(atFromAddress({ hash: '#at=https%3A%2F%2Fexample.com%2Fa.json', search: '?at=davis-square' }), 'davis-square');
  assert.equal(atFromAddress({ hash: '#at=https://example.com/a.json', search: '?at=https://example.com/b.json' }), null);
});
