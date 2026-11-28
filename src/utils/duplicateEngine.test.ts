import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeFilesForDuplicates,
  classifyFileCategory,
  formatBytes,
  generateSafeCleanupScript,
  generateSweepLauncherCmd,
  identifyDuplicateSizeCandidateIndexes,
} from './duplicateEngine';
import type { ScannedFileInput } from '../types/eyedecide';

const MB = 1024 * 1024;

const fixtureFiles: ScannedFileInput[] = [
  {
    id: '1',
    name: 'art_original.png',
    relativePath: 'Art\\art_original.png',
    folder: 'Art',
    sizeBytes: 10 * MB,
    lastModified: 1000,
    hash: 'deadbeef12345678',
  },
  {
    id: '2',
    name: 'art_original (1).png',
    relativePath: 'Inbox\\Unsorted\\art_original (1).png',
    folder: 'Inbox\\Unsorted',
    sizeBytes: 10 * MB,
    lastModified: 2000,
    hash: 'deadbeef12345678',
  },
  {
    id: '3',
    name: 'raw_clip.mp4',
    relativePath: 'VFX\\raw_clip.mp4',
    folder: 'VFX',
    sizeBytes: 75 * MB,
    lastModified: 1500,
    hash: '9988776655443322',
  },
];

test('classifyFileCategory and formatBytes categorize and format cleanly', () => {
  assert.equal(classifyFileCategory('render.webp'), 'images');
  assert.equal(classifyFileCategory('glitch.mp4'), 'videos');
  assert.equal(classifyFileCategory('pokie.html'), 'apps');
  assert.equal(classifyFileCategory('pack.zip'), 'archives');
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(10 * MB), '10.0 MB');
});

test('analyzeFilesForDuplicates marks shortest-depth copy as keeper and computes reclaimable bytes', () => {
  const report = analyzeFilesForDuplicates(fixtureFiles, {
    sourceLabel: 'Unit Fixture',
    isRealScan: false,
  });

  assert.equal(report.totalFiles, 3);
  assert.equal(report.duplicateGroupCount, 1);
  assert.equal(report.duplicateFileCount, 1);
  assert.equal(report.reclaimableBytes, 10 * MB);
  assert.equal(report.largeFileCount, 1);

  const keeper = report.files.find((f) => f.id === '1');
  const dupe = report.files.find((f) => f.id === '2');
  const large = report.files.find((f) => f.id === '3');
  assert.equal(keeper?.status, 'keeper');
  assert.equal(dupe?.status, 'duplicate');
  assert.equal(large?.status, 'large');
});

test('generateSafeCleanupScript produces recoverable Recycle Bin and Quarantine PowerShell scripts', () => {
  const report = analyzeFilesForDuplicates(fixtureFiles, {
    sourceLabel: 'Unit Fixture',
    isRealScan: false,
  });
  const dupes = report.files.filter((f) => f.status === 'duplicate');

  const recyclePs = generateSafeCleanupScript(dupes, 'C:\\Users\\Cam\\EyeDecide', 'recycle');
  assert.ok(recyclePs.includes('SendToRecycleBin'));
  assert.ok(recyclePs.includes('Inbox\\Unsorted\\art_original (1).png'));
  assert.ok(!recyclePs.includes('Remove-Item'));

  const quarantinePs = generateSafeCleanupScript(dupes, 'C:\\Users\\Cam\\EyeDecide', 'quarantine');
  assert.ok(quarantinePs.includes('_EYE_DECIDE_QUARANTINE'));
  assert.ok(quarantinePs.includes('Move-Item'));
});

test('analyzeFilesForDuplicates prefers organized keeper over shallower inbox copy', () => {
  const report = analyzeFilesForDuplicates(
    [
      {
        id: 'inbox-copy',
        name: 'goat_eye_neon_upscale_4k (1).png',
        relativePath: '01_Inbox_Drop\\goat_eye_neon_upscale_4k (1).png',
        folder: '01_Inbox_Drop',
        sizeBytes: 18 * MB,
        lastModified: 3000,
        hash: 'a1b2c3d4e5f60001',
      },
      {
        id: 'organized-keeper',
        name: 'goat_eye_neon_upscale_4k.png',
        relativePath: '02_AI_Art_Studio\\Keepers\\goat_eye_neon_upscale_4k.png',
        folder: '02_AI_Art_Studio\\Keepers',
        sizeBytes: 18 * MB,
        lastModified: 1000,
        hash: 'a1b2c3d4e5f60001',
      },
      {
        id: 'audio-copy',
        name: 'synth_bass_drop_128bpm_copy.wav',
        relativePath: '01_Inbox_Drop\\synth_bass_drop_128bpm_copy.wav',
        folder: '01_Inbox_Drop',
        sizeBytes: 34 * MB,
        lastModified: 4000,
        hash: 'a1b2c3d4e5f60002',
      },
      {
        id: 'audio-keeper',
        name: 'synth_bass_drop_128bpm.wav',
        relativePath: '03_Video_FX_Lab\\Audio_SFX\\synth_bass_drop_128bpm.wav',
        folder: '03_Video_FX_Lab\\Audio_SFX',
        sizeBytes: 34 * MB,
        lastModified: 2000,
        hash: 'a1b2c3d4e5f60002',
      },
    ],
    { sourceLabel: 'Smart Keeper Check', isRealScan: false }
  );

  assert.equal(report.files.find((f) => f.id === 'organized-keeper')?.status, 'keeper');
  assert.equal(report.files.find((f) => f.id === 'inbox-copy')?.status, 'duplicate');
  assert.equal(report.files.find((f) => f.id === 'audio-keeper')?.status, 'keeper');
  assert.equal(report.files.find((f) => f.id === 'audio-copy')?.status, 'duplicate');
});

test('preferredKeeperIds overrides default keeper and two-pass size pre-filter skips unique files', () => {
  const report = analyzeFilesForDuplicates(fixtureFiles, {
    sourceLabel: 'Manual Keeper Override',
    isRealScan: false,
    preferredKeeperIds: ['2'],
  });
  assert.equal(report.files.find((f) => f.id === '2')?.status, 'keeper');
  assert.equal(report.files.find((f) => f.id === '1')?.status, 'duplicate');

  const candidates = identifyDuplicateSizeCandidateIndexes([100, 2048, 100, 99999, 2048, 42]);
  assert.deepEqual([...candidates].sort((a, b) => a - b), [0, 1, 2, 4]);

  const cmd = generateSweepLauncherCmd();
  assert.ok(cmd.includes('Sweep-Duplicates.ps1'));
  assert.ok(cmd.includes('ExecutionPolicy Bypass'));
});


