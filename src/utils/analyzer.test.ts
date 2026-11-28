import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeManifest,
  buildCleanPackageJson,
  extractImportsFromSource,
  generateTerminalCommand,
} from './analyzer';

test('extractImportsFromSource captures ES, dynamic, and CJS package imports while ignoring relative and node builtins', () => {
  const sample = `
    import React from 'react';
    import { motion } from "motion/react";
    import fs from 'node:fs';
    import localHelper from './utils/helper';
    const express = require('express');
    const lazyChart = import('@google/genai/web');
  `;

  const found = extractImportsFromSource(sample).sort();
  assert.deepEqual(found, ['@google/genai', 'express', 'motion', 'react']);
});

test('analyzeManifest flags unused, redundant, and heavy-alternative packages accurately', () => {
  const manifest = JSON.stringify({
    name: 'demo-app',
    version: '1.2.0',
    scripts: {
      build: 'vite build',
    },
    dependencies: {
      react: '^19.0.0',
      moment: '^2.30.1',
      dayjs: '^1.11.10',
      'left-pad': '^1.3.0',
    },
    devDependencies: {
      vite: '^6.0.0',
      enzyme: '^3.11.0',
    },
  });

  const evidence = {
    react: ['src/App.tsx', 'src/main.tsx'],
    dayjs: ['src/utils/dates.ts'],
    moment: ['src/legacy/oldDate.ts'],
  };

  const report = analyzeManifest(manifest, evidence, {
    sourceLabel: 'Unit Test Project',
    scannedFilesCount: 12,
  });

  const byName = new Map(report.packages.map((p) => [p.name, p]));

  assert.equal(byName.get('react')?.status, 'active');
  assert.equal(byName.get('dayjs')?.status, 'active');
  assert.equal(byName.get('vite')?.status, 'active'); // toolchain script
  assert.equal(byName.get('moment')?.status, 'redundant'); // overlaps with dayjs
  assert.equal(byName.get('left-pad')?.status, 'unused'); // zero imports
  assert.equal(byName.get('enzyme')?.status, 'unused'); // zero imports
  assert.equal(report.summary.unusedCount, 2);
  assert.equal(report.summary.redundantCount, 1);
  assert.equal(report.summary.removableCount, 3);
  assert.ok(report.summary.reclaimableDiskMb > 0);
});

test('generateTerminalCommand formats uninstall and prune commands per package manager', () => {
  assert.equal(
    generateTerminalCommand(['moment', 'left-pad'], 'npm'),
    'npm uninstall moment left-pad'
  );
  assert.equal(
    generateTerminalCommand(['moment', 'left-pad'], 'pnpm', { pruneCache: true }),
    'pnpm remove moment left-pad && pnpm store prune'
  );
  assert.equal(
    generateTerminalCommand(['enzyme'], 'yarn'),
    'yarn remove enzyme'
  );
  assert.equal(
    generateTerminalCommand(['enzyme'], 'bun'),
    'bun remove enzyme'
  );
  assert.equal(
    generateTerminalCommand(['moment'], 'npm', { dryRun: true }),
    'npm uninstall moment --dry-run'
  );
});

test('buildCleanPackageJson removes specified dependencies cleanly and preserves others', () => {
  const raw = JSON.stringify(
    {
      name: 'clean-test',
      dependencies: { react: '^19.0.0', moment: '^2.30.1' },
      devDependencies: { vite: '^6.0.0', enzyme: '^3.11.0' },
    },
    null,
    2
  );

  const result = buildCleanPackageJson(raw, ['moment', 'enzyme']);
  assert.equal(result.removedCount, 2);
  const parsed = JSON.parse(result.cleanedJson);
  assert.deepEqual(parsed.dependencies, { react: '^19.0.0' });
  assert.deepEqual(parsed.devDependencies, { vite: '^6.0.0' });
});
