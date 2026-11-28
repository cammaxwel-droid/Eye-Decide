import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipArchive, computeCrc32 } from './zipBuilder';

test('computeCrc32 matches standard IEEE 802.3 CRC32 for "123456789"', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(computeCrc32(bytes), 0xcbf43926);
});

test('buildZipArchive emits valid PKZIP signatures and file names', () => {
  const zip = buildZipArchive([
    { name: 'NPM Optimizer.cmd', content: '@echo off\r\n' },
    { name: 'tools/python/tasks.ps1', content: 'function Show-OptimizerPythonSetup {}\n' },
    { name: 'hello.py', content: 'print("hello")\n' },
  ]);

  // Local file header signature PK\x03\x04
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);

  // EOCD signature PK\x05\x06 at end - 22
  const eocdOffset = zip.length - 22;
  assert.equal(zip[eocdOffset], 0x50);
  assert.equal(zip[eocdOffset + 1], 0x4b);
  assert.equal(zip[eocdOffset + 2], 0x05);
  assert.equal(zip[eocdOffset + 3], 0x06);

  // Total entry count = 3
  assert.equal(zip[eocdOffset + 8], 3);
  assert.equal(zip[eocdOffset + 10], 3);

  const text = new TextDecoder().decode(zip);
  assert.ok(text.includes('NPM Optimizer.cmd'));
  assert.ok(text.includes('tools/python/tasks.ps1'));
  assert.ok(text.includes('hello.py'));
});
