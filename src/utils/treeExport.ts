import type { AnalyzedFile, FolderNode, IconConfig, NamingStyle, SweepMode } from '../types/eyedecide';
import {
  formatBytes,
  generateSafeCleanupScript,
  generateSweepLauncherCmd,
} from './duplicateEngine';
import { renderIconToIcoBytes, renderIconToPngBytes } from './icoBuilder';
import {
  collectUniqueIcons,
  flattenTree,
  generateWindowsTreeCmd,
  generateWindowsTreeScript,
  getIconSlug,
  renderAsciiTree,
} from './treeEngine';
import { buildZipArchive, type ZipEntryInput } from './zipBuilder';

export function triggerBlobDownload(bytes: Uint8Array | string, mime: string, filename: string): void {
  const part =
    typeof bytes === 'string' ? bytes : (bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const blob = new Blob([part], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Generates and downloads the complete Windows Folder Tree Builder ZIP
 * (Run-EyeDecide.cmd + Build-EyeDecideTree.ps1 + folder-tree.txt + README.txt + icons/*.ico).
 */
export async function exportFolderBuilderZip(
  folders: FolderNode[],
  rootPath: string,
  namingStyle: NamingStyle
): Promise<{ folderCount: number; iconCount: number; filename: string }> {
  const flat = flattenTree(folders, rootPath, namingStyle);
  const uniqueIcons = collectUniqueIcons(folders);
  const psScript = generateWindowsTreeScript(folders, rootPath, namingStyle);
  const asciiTree = renderAsciiTree(folders, rootPath, namingStyle);

  const entries: ZipEntryInput[] = [
    { name: 'Run-EyeDecide.cmd', content: generateWindowsTreeCmd() },
    { name: 'Build-EyeDecideTree.ps1', content: psScript },
    { name: 'folder-tree.txt', content: asciiTree + '\r\n' },
    {
      name: 'README.txt',
      content: [
        'EYE DECIDE — Windows Folder Tree & Custom Icon Builder',
        '======================================================',
        '',
        '1. Extract this entire ZIP into any folder on your ThinkPad.',
        '2. Double-click Run-EyeDecide.cmd.',
        `3. It will create ${flat.length} folders inside: ${rootPath}`,
        `   and apply all ${uniqueIcons.length} custom semi-opaque .ico icons automatically via desktop.ini.`,
        '',
        'Safe & non-destructive: existing files inside matching folders are never deleted.',
        '',
      ].join('\r\n'),
    },
  ];

  for (const item of uniqueIcons) {
    const icoBytes = await renderIconToIcoBytes(item.icon, 256);
    entries.push({ name: `icons/${item.filename}`, content: icoBytes });
  }

  const zipBytes = buildZipArchive(entries);
  const filename = 'EyeDecide-FolderBuilder.zip';
  triggerBlobDownload(zipBytes, 'application/zip', filename);
  return { folderCount: flat.length, iconCount: uniqueIcons.length, filename };
}

/**
 * Generates and downloads a self-contained Windows Duplicate Sweep Pack ZIP
 * (Run-Sweep.cmd + Sweep-Duplicates.ps1 + README.txt) so users can double-click to run.
 */
export function exportDuplicateSweepZip(
  filesToSweep: AnalyzedFile[],
  targetRoot: string,
  mode: SweepMode
): { filename: string; fileCount: number } {
  const psScript = generateSafeCleanupScript(filesToSweep, targetRoot, mode);
  const totalBytes = filesToSweep.reduce((s, f) => s + f.sizeBytes, 0);
  const entries: ZipEntryInput[] = [
    { name: 'Run-Sweep.cmd', content: generateSweepLauncherCmd() },
    { name: 'Sweep-Duplicates.ps1', content: psScript },
    {
      name: 'README.txt',
      content: [
        'EYE DECIDE — Safe Duplicate Sweep Pack',
        '======================================',
        '',
        `Mode: ${mode === 'recycle' ? 'Windows Recycle Bin (recoverable)' : '_EYE_DECIDE_QUARANTINE folder (reviewable)'}`,
        `Target Folder: ${targetRoot}`,
        `Files Queued: ${filesToSweep.length} (${formatBytes(totalBytes)})`,
        '',
        '1. Extract this ZIP anywhere on your ThinkPad.',
        '2. Double-click Run-Sweep.cmd.',
        '3. Only the exact listed relative paths will be moved; keepers are never touched.',
        '',
      ].join('\r\n'),
    },
  ];
  const zipBytes = buildZipArchive(entries);
  const filename = 'EyeDecide-DuplicateSweep.zip';
  triggerBlobDownload(zipBytes, 'application/zip', filename);
  return { filename, fileCount: filesToSweep.length };
}

export async function downloadSingleIcon(icon: IconConfig, format: 'ico' | 'png'): Promise<string> {
  const bytes =
    format === 'ico'
      ? await renderIconToIcoBytes(icon, 256)
      : await renderIconToPngBytes(icon, 256);
  const mime = format === 'ico' ? 'image/x-icon' : 'image/png';
  const ext = format === 'ico' ? '.ico' : '.png';
  const filename = getIconSlug(icon).replace(/\.ico$/, ext);
  triggerBlobDownload(bytes, mime, filename);
  return filename;
}
