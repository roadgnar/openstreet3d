// node --test kit/get-blocks.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, existsSync, readFileSync, readdirSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { target, get } from './get-blocks.mjs';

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

test('a linked target is refused, even a dangling one, and so is a folder', () => {
  const d = fresh(), b = join(d, 'blocks');
  writeFileSync(join(d, 'real'), ''); symlinkSync(join(d, 'real'), join(b, 'a.bin')); symlinkSync(join(d, 'nowhere'), join(b, 'c.bin')); mkdirSync(join(b, 'e.bin'));
  for (const id of ['a', 'c', 'e']) assert.throws(() => target(b, `${id}.json`, `${id}.bin`), /not a plain file/);
  assert.equal(existsSync(join(d, 'nowhere')), false);
});

// get() with a stand-in for fetch, so no test touches the network.
const serve = (res) => { const urls = []; globalThis.fetch = async u => { urls.push(u); return typeof res === 'function' ? res() : res; }; return urls; };
const block = (b, id, file = `${id}.bin`) => writeFileSync(join(b, `${id}.json`), JSON.stringify({ file }));

test('get downloads missing scans, skips ones already there and other files', async () => {
  const b = join(fresh(), 'blocks'); block(b, 'a'); block(b, 'b'); writeFileSync(join(b, 'b.bin'), 'old'); writeFileSync(join(b, 'notes.txt'), '');
  const urls = serve(() => new Response('new')); await get(b);
  assert.deepEqual(urls, ['https://openstreet3d.org/v1/blocks/a.bin']);
  assert.equal(readFileSync(join(b, 'a.bin'), 'utf8'), 'new'); assert.equal(readFileSync(join(b, 'b.bin'), 'utf8'), 'old');
  assert.deepEqual(readdirSync(b).sort(), ['a.bin', 'a.json', 'b.bin', 'b.json', 'notes.txt']);
});

test('a failed download leaves nothing behind, so the next run tries again', async () => {
  const b = join(fresh(), 'blocks'); block(b, 'a');
  serve(new Response('', { status: 404 })); await assert.rejects(get(b), /a\.json: 404/);
  serve({ ok: true, arrayBuffer: async () => { throw Error('terminated'); } }); await assert.rejects(get(b), /terminated/);
  assert.deepEqual(readdirSync(b), ['a.json']);
});

test('a write cut short leaves no partial scan', { skip: process.platform === 'win32' }, () => {
  const b = join(fresh(), 'blocks'); block(b, 'a'); writeFileSync(join(b, 'a.bin.part'), 'stale');
  const code = `globalThis.fetch = async () => new Response(new Uint8Array(1e6)); const { get } = await import(${JSON.stringify(new URL('./get-blocks.mjs', import.meta.url).href)}); await get(${JSON.stringify(b)});`;
  const r = spawnSync('bash', ['-c', 'ulimit -f 8; exec "$0" --input-type=module -e "$1"', process.execPath, code], { encoding: 'utf8' });
  assert.match(r.stderr, /a\.json: .*EFBIG/); assert.deepEqual(readdirSync(b), ['a.json']);
});

test('a leftover .part link is replaced, not followed', async () => {
  const d = fresh(), b = join(d, 'blocks'); block(b, 'a'); symlinkSync(join(d, 'nowhere'), join(b, 'a.bin.part'));
  serve(() => new Response('new')); await get(b);
  assert.equal(existsSync(join(d, 'nowhere')), false); assert.deepEqual(readdirSync(b).sort(), ['a.bin', 'a.json']);
});

test('get stops at a linked scan and writes nothing through it', async () => {
  const d = fresh(), b = join(d, 'blocks'); block(b, 'a'); symlinkSync(join(d, 'nowhere'), join(b, 'a.bin'));
  const urls = serve(() => new Response('new')); await assert.rejects(get(b), /a\.json: a\.bin exists but is not a plain file/);
  assert.deepEqual(urls, []); assert.equal(existsSync(join(d, 'nowhere')), false);
});

test('a network error names the block and the cause', async () => {
  const b = join(fresh(), 'blocks'); block(b, 'a');
  globalThis.fetch = async () => { throw TypeError('fetch failed', { cause: Object.assign(Error('getaddrinfo'), { code: 'ENOTFOUND' }) }); };
  await assert.rejects(get(b), { message: 'a.json: fetch failed (ENOTFOUND)' });
  serve({ ok: true, arrayBuffer: async () => { throw Error('terminated', { cause: Error('other side closed') }); } });
  await assert.rejects(get(b), { message: 'a.json: terminated (other side closed)' }); assert.deepEqual(readdirSync(b), ['a.json']);
});

test('a bad block json names the file', async () => {
  const b = join(fresh(), 'blocks'); writeFileSync(join(b, 'a.json'), '{'); serve(new Response(''));
  await assert.rejects(get(b), /^Error: a\.json: /);
  writeFileSync(join(b, 'a.json'), 'null'); await assert.rejects(get(b), /^Error: a\.json: /);
});
