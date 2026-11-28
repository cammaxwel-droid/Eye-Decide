import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSavedTaskCommandPreview,
  isValidRegistryPackageName,
  parseToolkitArguments,
  redactAndBoundOutput,
  updateNpmrcContent,
} from './surekitEngine';

test('parseToolkitArguments preserves quoted strings and rejects unclosed quotes', () => {
  const parsed = parseToolkitArguments('--output "my folder" --label=\'hello world\' "" C:\\path\\');
  assert.deepEqual(parsed, ['--output', 'my folder', '--label=hello world', '', 'C:\\path\\']);
  assert.deepEqual(parseToolkitArguments(''), []);
  assert.throws(() => parseToolkitArguments('"unclosed'), /quote was left open/);
  assert.throws(() => parseToolkitArguments('bad\nline'), /single line/);
});

test('isValidRegistryPackageName validates npm names and blocks shell/URL injection', () => {
  assert.equal(isValidRegistryPackageName('lodash'), true);
  assert.equal(isValidRegistryPackageName('@scope/my-pkg_1'), true);
  assert.equal(isValidRegistryPackageName('sample & whoami'), false);
  assert.equal(isValidRegistryPackageName('https://evil.test/pkg.tgz'), false);
});

test('redactAndBoundOutput masks credentials before truncating to 60 lines / 12,000 chars', () => {
  const longSecret = 'token=' + 's'.repeat(13000);
  assert.equal(redactAndBoundOutput(longSecret), 'token=[redacted]');

  const mixed = 'https://user:pass@example.test\npassword=mysecret';
  const cleaned = redactAndBoundOutput(mixed);
  assert.ok(!cleaned.includes('user:pass'));
  assert.ok(!cleaned.includes('mysecret'));
  assert.ok(cleaned.includes('[redacted]'));

  const ninetyLines = Array.from({ length: 90 }, (_, i) => `line ${i + 1}`).join('\n');
  assert.equal(redactAndBoundOutput(ninetyLines).split('\n').length, 60);
});

test('updateNpmrcContent validates registry URLs, booleans, and preserves comments', () => {
  const base = '# Keep this comment\n//example.test/:_authToken=fixture-secret\nfund=true\n';
  const updated = updateNpmrcContent(base, 'fund', 'false');
  assert.ok(updated.nextContent.includes('# Keep this comment'));
  assert.ok(updated.nextContent.includes('fund=false'));
  assert.ok(!updated.nextContent.includes('fund=true'));

  const reset = updateNpmrcContent(updated.nextContent, 'fund', 'RESET');
  assert.ok(!reset.nextContent.includes('fund='));

  assert.throws(
    () => updateNpmrcContent(base, 'registry', 'https://name:secret@example.test'),
    /without embedded credentials/
  );
  assert.throws(() => updateNpmrcContent(base, 'save-exact', 'invalid'), /must be true or false/);
});

test('formatSavedTaskCommandPreview builds safe preview strings per task kind', () => {
  assert.equal(
    formatSavedTaskCommandPreview({
      id: '1',
      name: 'My test',
      project: 'C:\\proj',
      kind: 'npm',
      target: 'test',
      arguments: ['two words', '&'],
    }),
    'npm.cmd run-script --global=false --workspaces=false test -- "two words" &'
  );
  assert.equal(
    formatSavedTaskCommandPreview({
      id: '2',
      name: 'Python hello',
      project: 'C:\\proj',
      kind: 'python',
      target: 'hello.py',
      arguments: ['--fast'],
    }),
    'python.exe -B hello.py --fast'
  );
});
