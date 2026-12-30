// node --test kit/get-blocks.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { target } from './get-blocks.mjs';

const fresh = () => { const d = mkdtempSync(join(tmpdir(), 'blocks-')); mkdirSync(join(d, 'blocks')); return d; };

test('a new block goes next to its json', () => {
  const d = fresh(); assert.equal(target(join(d, 'blocks'), 'davis-square.json', 'davis-square.bin'), join(d, 'blocks', 'davis-square.bin'));
});

test('a block already there is skipped', () => {
  const d = fresh(); writeFileSync(join(d, 'blocks', 'a.bin'), ''); assert.equal(target(join(d, 'blocks'), 'a.json', 'a.bin'), null);
});

test('names outside the folder or not matching the json are refused', () => {
  const b = join(fresh(), 'blocks');
  for (const file of ['../x', '../a.bin', '/tmp/x', '/tmp/a.bin', 'sub/a.bin', 'b.bin', 'a.BIN', '', undefined, null, 1])
    assert.throws(() => target(b, 'a.json', file), /a\.json: bad file/, String(file));
});

test('a symlinked target is refused, even a dangling one', () => {
  const d = fresh(), b = join(d, 'blocks');
  writeFileSync(join(d, 'real'), ''); symlinkSync(join(d, 'real'), join(b, 'a.bin')); symlinkSync(join(d, 'nowhere'), join(b, 'c.bin'));
  assert.throws(() => target(b, 'a.json', 'a.bin'), /not a plain file/);
  assert.throws(() => target(b, 'c.json', 'c.bin'), /not a plain file/);
  assert.equal(existsSync(join(d, 'nowhere')), false);
});
