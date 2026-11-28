import type {
  FlattenedFolder,
  FolderNode,
  IconConfig,
  NamingStyle,
} from '../types/eyedecide';

/**
 * Strips Windows-illegal filename characters while keeping names crisp.
 */
export function sanitizeWindowsSegment(raw: string): string {
  const cleaned = raw
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '');
  return cleaned || 'New Folder';
}

export function formatFolderName(rawName: string, style: NamingStyle, siblingIndex: number): string {
  const clean = sanitizeWindowsSegment(rawName);
  const num = String(siblingIndex + 1).padStart(2, '0');
  switch (style) {
    case 'original':
      return clean;
    case 'numbered':
      return `${num}_${clean.replace(/\s+/g, '_')}`;
    case 'bracketed':
      return `[${num}] ${clean}`;
    case 'kebab':
      return clean
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `folder-${num}`;
    case 'uppercase':
      return clean.toUpperCase().replace(/\s+/g, '_');
  }
}

export function normalizeRootPath(rootPath: string): string {
  const trimmed = rootPath.trim().replace(/[\\/]+$/, '');
  return trimmed || 'C:\\Users\\ThinkPad\\EyeDecide';
}

export function flattenTree(
  nodes: FolderNode[],
  rootPath: string,
  style: NamingStyle
): FlattenedFolder[] {
  const normalizedRoot = normalizeRootPath(rootPath);
  const result: FlattenedFolder[] = [];
  let counter = 0;

  const walk = (
    list: FolderNode[],
    parentId: string | null,
    parentRel: string,
    depth: number,
    rootGroupId: string,
    rootGroupName: string
  ) => {
    list.forEach((node, siblingIdx) => {
      counter += 1;
      const formattedName = formatFolderName(node.name, style, siblingIdx);
      const relativePath = parentRel ? `${parentRel}\\${formattedName}` : formattedName;
      const fullPath = `${normalizedRoot}\\${relativePath}`;
      const groupId = depth === 0 ? node.id : rootGroupId;
      const groupName = depth === 0 ? formattedName : rootGroupName;

      result.push({
        index: counter,
        code: String(counter).padStart(3, '0'),
        id: node.id,
        parentId,
        rootGroupId: groupId,
        rootGroupName: groupName,
        depth,
        rawName: node.name,
        formattedName,
        relativePath,
        fullPath,
        childCount: node.children.length,
        note: node.note ?? '',
        icon: node.icon,
      });

      if (node.children.length > 0) {
        walk(node.children, node.id, relativePath, depth + 1, groupId, groupName);
      }
    });
  };

  walk(nodes, null, '', 0, '', '');
  return result;
}

export function renderAsciiTree(
  nodes: FolderNode[],
  rootPath: string,
  style: NamingStyle
): string {
  const normalizedRoot = normalizeRootPath(rootPath);
  const lines: string[] = [normalizedRoot];

  const walk = (list: FolderNode[], prefix: string) => {
    list.forEach((node, idx) => {
      const isLast = idx === list.length - 1;
      const connector = isLast ? '└── ' : '├── ';
      const formatted = formatFolderName(node.name, style, idx);
      const iconTag = `[${node.icon.motif}:${node.icon.accent}]`;
      lines.push(`${prefix}${connector}${formatted}  ${iconTag}`);
      if (node.children.length > 0) {
        walk(node.children, prefix + (isLast ? '    ' : '│   '));
      }
    });
  };

  walk(nodes, '');
  return lines.join('\n');
}

export function getIconSlug(icon: IconConfig): string {
  const opacityPct = Math.round(icon.opacity * 100);
  return `${icon.shape}-${icon.motif}-${icon.accent}-${icon.ringStyle}-${opacityPct}.ico`;
}

export function collectUniqueIcons(nodes: FolderNode[]): { filename: string; icon: IconConfig }[] {
  const map = new Map<string, IconConfig>();
  const walk = (list: FolderNode[]) => {
    for (const node of list) {
      const slug = getIconSlug(node.icon);
      if (!map.has(slug)) {
        map.set(slug, node.icon);
      }
      if (node.children.length > 0) walk(node.children);
    }
  };
  walk(nodes);
  return Array.from(map.entries()).map(([filename, icon]) => ({ filename, icon }));
}

function escapePsSingle(val: string): string {
  return val.replace(/'/g, "''");
}

/**
 * Generates a safe, idempotent Windows PowerShell builder that creates every folder,
 * copies custom .ico files into <Root>\_icons, writes desktop.ini IconResource entries,
 * and sets Windows Explorer read-only/system attributes so icons appear immediately.
 */
export function generateWindowsTreeScript(
  nodes: FolderNode[],
  rootPath: string,
  style: NamingStyle
): string {
  const flat = flattenTree(nodes, rootPath, style);
  const normalizedRoot = normalizeRootPath(rootPath);

  const lines: string[] = [
    '# Eye Decide — Windows Folder Tree & Custom Icon Builder',
    '# Safe & non-destructive: creates missing folders and applies custom .ico icons.',
    'param(',
    `    [string]$RootPath = '${escapePsSingle(normalizedRoot)}'`,
    ')',
    '',
    "$ErrorActionPreference = 'Stop'",
    '$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path',
    '$SourceIcons = Join-Path $ScriptDir "icons"',
    '$TargetIcons = Join-Path $RootPath "_icons"',
    '',
    'Write-Host ""',
    'Write-Host "EYE DECIDE // Building folder tree at: $RootPath" -ForegroundColor Red',
    'New-Item -ItemType Directory -Path $RootPath -Force | Out-Null',
    'New-Item -ItemType Directory -Path $TargetIcons -Force | Out-Null',
    '',
    'if (Test-Path -LiteralPath $SourceIcons) {',
    '    Copy-Item -Path (Join-Path $SourceIcons "*.ico") -Destination $TargetIcons -Force -ErrorAction SilentlyContinue',
    '    & attrib.exe +h "$TargetIcons" | Out-Null',
    '}',
    '',
    'function Set-EyeDecideFolderIcon {',
    '    param([string]$FolderPath, [string]$IconFile)',
    '    New-Item -ItemType Directory -Path $FolderPath -Force | Out-Null',
    '    $icoFull = Join-Path $TargetIcons $IconFile',
    '    if (-not (Test-Path -LiteralPath $icoFull)) { return }',
    '    $iniPath = Join-Path $FolderPath "desktop.ini"',
    '    if (Test-Path -LiteralPath $iniPath) {',
    '        & attrib.exe -h -s -r "$iniPath" | Out-Null',
    '    }',
    '    $iniContent = "[.ShellClassInfo]`r`nIconResource=$icoFull,0`r`n[ViewState]`r`nMode=`r`nVid=`r`nFolderType=Generic`r`n"',
    '    [System.IO.File]::WriteAllText($iniPath, $iniContent, [System.Text.Encoding]::Unicode)',
    '    & attrib.exe +h +s "$iniPath" | Out-Null',
    '    & attrib.exe +r "$FolderPath" | Out-Null',
    '}',
    '',
    `$Folders = @(`,
  ];

  flat.forEach((f, idx) => {
    const iconFile = getIconSlug(f.icon);
    const comma = idx < flat.length - 1 ? ',' : '';
    lines.push(
      `    @{ Rel = '${escapePsSingle(f.relativePath)}'; Icon = '${escapePsSingle(iconFile)}' }${comma}`
    );
  });

  lines.push(
    ')',
    '',
    'foreach ($item in $Folders) {',
    '    $target = Join-Path $RootPath $item.Rel',
    '    Set-EyeDecideFolderIcon -FolderPath $target -IconFile $item.Icon',
    '    Write-Host ("  [OK] " + $item.Rel) -ForegroundColor Green',
    '}',
    '',
    '# Refresh Windows Explorer icon cache notification',
    'try {',
    '    & ie4uinit.exe -show | Out-Null',
    '} catch {}',
    '',
    'Write-Host ""',
    `Write-Host "Done! Created/styled ${flat.length} folders in $RootPath" -ForegroundColor Green`,
    'Write-Host "Tip: If icons do not refresh immediately, close and reopen that Explorer window." -ForegroundColor DarkGray',
    ''
  );

  return lines.join('\r\n');
}

export function generateWindowsTreeCmd(): string {
  return [
    '@echo off',
    'title Eye Decide - Folder Tree Builder',
    'cd /d "%~dp0"',
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Build-EyeDecideTree.ps1"',
    'echo.',
    'pause',
    '',
  ].join('\r\n');
}

export function findFolderById(nodes: FolderNode[], id: string): FolderNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findFolderById(node.children, id);
    if (found) return found;
  }
  return null;
}

export function addChildFolder(
  nodes: FolderNode[],
  parentId: string | null,
  newFolder: FolderNode
): FolderNode[] {
  if (parentId === null) {
    return [...nodes, newFolder];
  }
  return nodes.map((node) => {
    if (node.id === parentId) {
      return { ...node, children: [...node.children, newFolder] };
    }
    if (node.children.length > 0) {
      return { ...node, children: addChildFolder(node.children, parentId, newFolder) };
    }
    return node;
  });
}

export function updateFolderNode(
  nodes: FolderNode[],
  id: string,
  updater: (node: FolderNode) => FolderNode
): FolderNode[] {
  return nodes.map((node) => {
    if (node.id === id) {
      return updater(node);
    }
    if (node.children.length > 0) {
      return { ...node, children: updateFolderNode(node.children, id, updater) };
    }
    return node;
  });
}

export function deleteFolderNode(nodes: FolderNode[], id: string): FolderNode[] {
  return nodes
    .filter((node) => node.id !== id)
    .map((node) =>
      node.children.length > 0
        ? { ...node, children: deleteFolderNode(node.children, id) }
        : node
    );
}

/**
 * Moves a folder up or down among its immediate siblings while preserving hierarchy.
 */
export function moveFolderSibling(
  nodes: FolderNode[],
  id: string,
  direction: 'up' | 'down'
): FolderNode[] {
  const idx = nodes.findIndex((n) => n.id === id);
  if (idx !== -1) {
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= nodes.length) return nodes;
    const copy = [...nodes];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    return copy;
  }

  let changed = false;
  const next = nodes.map((node) => {
    if (node.children.length === 0) return node;
    const updatedChildren = moveFolderSibling(node.children, id, direction);
    if (updatedChildren !== node.children) {
      changed = true;
      return { ...node, children: updatedChildren };
    }
    return node;
  });
  return changed ? next : nodes;
}

/**
 * Returns whether a folder can move up/down among its immediate siblings.
 */
export function getSiblingMoveBounds(
  nodes: FolderNode[],
  id: string
): { canMoveUp: boolean; canMoveDown: boolean } {
  const idx = nodes.findIndex((n) => n.id === id);
  if (idx !== -1) {
    return {
      canMoveUp: idx > 0,
      canMoveDown: idx < nodes.length - 1,
    };
  }
  for (const node of nodes) {
    if (node.children.length > 0) {
      const found = getSiblingMoveBounds(node.children, id);
      if (found.canMoveUp || found.canMoveDown) return found;
      if (node.children.some((c) => c.id === id)) return found;
    }
  }
  return { canMoveUp: false, canMoveDown: false };
}

/**
 * Applies a chosen icon configuration to every top-level root branch.
 */
export function applyIconToRoots(nodes: FolderNode[], icon: IconConfig): FolderNode[] {
  return nodes.map((node, idx) => ({
    ...node,
    icon: {
      ...icon,
      id: `${icon.id}-root-${idx}`,
    },
  }));
}

