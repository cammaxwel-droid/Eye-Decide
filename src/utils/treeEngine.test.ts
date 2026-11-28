import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addChildFolder,
  applyIconToRoots,
  deleteFolderNode,
  flattenTree,
  formatFolderName,
  generateWindowsTreeScript,
  getSiblingMoveBounds,
  moveFolderSibling,
  renderAsciiTree,
  sanitizeWindowsSegment,
  updateFolderNode,
} from './treeEngine';
import type { FolderNode, IconConfig } from '../types/eyedecide';

const sampleIcon: IconConfig = {
  id: 'ico-1',
  label: 'Goat Eye Coral',
  shape: 'goat-emblem',
  motif: 'goat-eye',
  accent: 'coral',
  opacity: 0.48,
  ringStyle: 'layered',
};

const sampleTree: FolderNode[] = [
  {
    id: 'root-1',
    name: 'AI Art Studio',
    note: 'Generations',
    icon: sampleIcon,
    children: [
      {
        id: 'child-1',
        name: 'Keepers',
        note: 'Best renders',
        icon: { ...sampleIcon, id: 'ico-2', accent: 'emerald' },
        children: [],
      },
    ],
  },
];

test('sanitizeWindowsSegment removes illegal Windows filename characters', () => {
  assert.equal(sanitizeWindowsSegment('My:Illegal*Folder?<>|'), 'MyIllegalFolder');
  assert.equal(sanitizeWindowsSegment('   ...  '), 'New Folder');
});

test('formatFolderName applies numbered, bracketed, kebab, and uppercase styles', () => {
  assert.equal(formatFolderName('AI Art Studio', 'numbered', 0), '01_AI_Art_Studio');
  assert.equal(formatFolderName('AI Art Studio', 'bracketed', 2), '[03] AI Art Studio');
  assert.equal(formatFolderName('AI Art Studio', 'kebab', 0), 'ai-art-studio');
  assert.equal(formatFolderName('AI Art Studio', 'uppercase', 0), 'AI_ART_STUDIO');
});

test('flattenTree and renderAsciiTree emit accurate hierarchy and indices', () => {
  const flat = flattenTree(sampleTree, 'C:\\Users\\Cam\\EyeDecide', 'numbered');
  assert.equal(flat.length, 2);
  assert.equal(flat[0].code, '001');
  assert.equal(flat[0].relativePath, '01_AI_Art_Studio');
  assert.equal(flat[1].code, '002');
  assert.equal(flat[1].relativePath, '01_AI_Art_Studio\\01_Keepers');

  const ascii = renderAsciiTree(sampleTree, 'C:\\Users\\Cam\\EyeDecide', 'numbered');
  assert.ok(ascii.includes('01_AI_Art_Studio'));
  assert.ok(ascii.includes('└── 01_Keepers'));
});

test('generateWindowsTreeScript writes desktop.ini and Explorer folder attributes', () => {
  const ps1 = generateWindowsTreeScript(sampleTree, 'C:\\Users\\Cam\\EyeDecide', 'numbered');
  assert.ok(ps1.includes('[.ShellClassInfo]'));
  assert.ok(ps1.includes('IconResource=$icoFull,0'));
  assert.ok(ps1.includes('attrib.exe +h +s'));
  assert.ok(ps1.includes('attrib.exe +r'));
  assert.ok(ps1.includes('01_AI_Art_Studio\\01_Keepers'));
});

test('immutable tree CRUD helpers add, update, and delete nodes cleanly', () => {
  const added = addChildFolder(sampleTree, 'root-1', {
    id: 'child-2',
    name: 'Prompts',
    icon: sampleIcon,
    children: [],
  });
  assert.equal(added[0].children.length, 2);
  assert.equal(sampleTree[0].children.length, 1);

  const renamed = updateFolderNode(added, 'child-2', (n) => ({ ...n, name: 'Prompt Vault' }));
  assert.equal(renamed[0].children[1].name, 'Prompt Vault');

  const pruned = deleteFolderNode(renamed, 'child-1');
  assert.equal(pruned[0].children.length, 1);
  assert.equal(pruned[0].children[0].id, 'child-2');
});

test('moveFolderSibling reorders siblings cleanly and applyIconToRoots themes all top branches', () => {
  const withSecondRoot = addChildFolder(sampleTree, null, {
    id: 'root-2',
    name: 'Video FX Lab',
    icon: { ...sampleIcon, id: 'ico-v', accent: 'white' },
    children: [],
  });
  const withSecondChild = addChildFolder(withSecondRoot, 'root-1', {
    id: 'child-2',
    name: 'Prompts',
    icon: sampleIcon,
    children: [],
  });

  assert.deepEqual(getSiblingMoveBounds(withSecondChild, 'root-1'), {
    canMoveUp: false,
    canMoveDown: true,
  });
  assert.deepEqual(getSiblingMoveBounds(withSecondChild, 'child-2'), {
    canMoveUp: true,
    canMoveDown: false,
  });

  const movedRoot = moveFolderSibling(withSecondChild, 'root-2', 'up');
  assert.equal(movedRoot[0].id, 'root-2');
  assert.equal(movedRoot[1].id, 'root-1');

  const movedChild = moveFolderSibling(movedRoot, 'child-2', 'up');
  assert.equal(movedChild[1].children[0].id, 'child-2');

  const themed = applyIconToRoots(movedChild, { ...sampleIcon, accent: 'emerald' });
  assert.equal(themed[0].icon.accent, 'emerald');
  assert.equal(themed[1].icon.accent, 'emerald');
});

