import test from 'node:test';
import assert from 'node:assert/strict';
import { encodePngToIco } from './icoBuilder';

test('encodePngToIco writes valid Windows ICONDIR, ICONDIRENTRY, and PNG payload', () => {
  const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
  const ico = encodePngToIco(fakePng, 256, 256);

  assert.equal(ico.length, 22 + fakePng.length);
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  assert.equal(view.getUint16(0, true), 0); // reserved
  assert.equal(view.getUint16(2, true), 1); // type = ICO
  assert.equal(view.getUint16(4, true), 1); // count = 1
  assert.equal(ico[6], 0); // 256px encoded as 0
  assert.equal(ico[7], 0);
  assert.equal(view.getUint16(12, true), 32); // 32bpp
  assert.equal(view.getUint32(14, true), fakePng.length);
  assert.equal(view.getUint32(18, true), 22);
  // Verify PNG magic signature at offset 22
  assert.deepEqual(Array.from(ico.slice(22, 30)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
});
