import type {
  AnalyzedFile,
  CategoryBreakdownItem,
  DuplicateGroup,
  DuplicateScanReport,
  FileCategory,
  ScannedFileInput,
  SweepMode,
} from '../types/eyedecide';

const LARGE_FILE_THRESHOLD_BYTES = 50 * 1024 * 1024; // 50 MB

const EXTENSION_CATEGORY_MAP: Record<string, FileCategory> = {
  // Images & AI Art
  png: 'images',
  jpg: 'images',
  jpeg: 'images',
  webp: 'images',
  gif: 'images',
  svg: 'images',
  bmp: 'images',
  ico: 'images',
  psd: 'images',
  tif: 'images',
  tiff: 'images',
  avif: 'images',
  // Videos & VFX
  mp4: 'videos',
  mov: 'videos',
  mkv: 'videos',
  webm: 'videos',
  avi: 'videos',
  m4v: 'videos',
  gifv: 'videos',
  // Apps, Games & Scripts
  exe: 'apps',
  msi: 'apps',
  cmd: 'apps',
  bat: 'apps',
  ps1: 'apps',
  html: 'apps',
  js: 'apps',
  ts: 'apps',
  tsx: 'apps',
  py: 'apps',
  json: 'apps',
  // Archives & Models
  zip: 'archives',
  rar: 'archives',
  '7z': 'archives',
  tar: 'archives',
  gz: 'archives',
  iso: 'archives',
  safetensors: 'archives',
  ckpt: 'archives',
  // Audio
  mp3: 'audio',
  wav: 'audio',
  flac: 'audio',
  ogg: 'audio',
  m4a: 'audio',
  aac: 'audio',
};

const CATEGORY_LABELS: Record<FileCategory, string> = {
  images: 'Images & AI Art',
  videos: 'Videos & VFX',
  apps: 'Apps & Scripts',
  archives: 'Archives & Packs',
  audio: 'Audio & SFX',
  other: 'Other Files',
};

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx <= 0 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function classifyFileCategory(filename: string): FileCategory {
  const ext = getExtension(filename);
  return EXTENSION_CATEGORY_MAP[ext] ?? 'other';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, exp);
  return `${val >= 100 || exp === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[exp]}`;
}

const COPY_FILENAME_PATTERN =
  /\(\d+\)|[\s._-]copy\b|\bcopy of\b|[\s._-]dup\b|\bduplicate\b|[\s._-]backup\b/i;
const UNSORTED_FOLDER_PATTERN =
  /(^|[\\/])(\d+_)?(inbox|unsorted|to_sort|downloads|temp|tmp|dump|desktop)([\\/._-]|$)/i;
const ORGANIZED_FOLDER_PATTERN =
  /(^|[\\/])(\d+_)?(keepers|final|masters|studio|audio|sfx|renders|library|archive|vault|releases)([\\/._-]|$)/i;

/**
 * Lower score = stronger candidate to keep as the original copy.
 * Penalizes copy-style names like `(1)` or `_copy` and inbox/unsorted folders,
 * while favoring organized library folders.
 */
export function scoreKeeperPriority(file: ScannedFileInput): number {
  let score = 0;
  if (COPY_FILENAME_PATTERN.test(file.name)) score += 50;
  if (UNSORTED_FOLDER_PATTERN.test(file.folder) || UNSORTED_FOLDER_PATTERN.test(file.relativePath)) {
    score += 40;
  }
  if (ORGANIZED_FOLDER_PATTERN.test(file.folder) || ORGANIZED_FOLDER_PATTERN.test(file.relativePath)) {
    score -= 20;
  }
  return score;
}

/**
 * Groups scanned files by exact content hash, marks the cleanest/oldest path as keeper
 * (honoring any user-promoted keeper IDs), flags extra copies as duplicates, and computes
 * reclaimable space and category breakdown.
 */
export function analyzeFilesForDuplicates(
  inputs: ScannedFileInput[],
  options: {
    sourceLabel: string;
    isRealScan: boolean;
    preferredKeeperIds?: ReadonlySet<string> | string[];
  }
): DuplicateScanReport {
  const preferredSet =
    options.preferredKeeperIds instanceof Set
      ? options.preferredKeeperIds
      : new Set(options.preferredKeeperIds ?? []);

  const byHash = new Map<string, ScannedFileInput[]>();
  for (const file of inputs) {
    const key = `${file.hash}::${file.sizeBytes}`;
    const list = byHash.get(key) ?? [];
    list.push(file);
    byHash.set(key, list);
  }

  const analyzed: AnalyzedFile[] = [];
  const groups: DuplicateGroup[] = [];
  let groupCounter = 0;

  for (const [, bucket] of byHash.entries()) {
    if (bucket.length > 1) {
      groupCounter += 1;
      const groupId = `DUP-${String(groupCounter).padStart(3, '0')}`;
      // Keeper heuristic: explicit user preference first, then clean organized path, then earliest modified time, then shorter depth
      const sorted = [...bucket].sort((a, b) => {
        const prefA = preferredSet.has(a.id) ? 0 : 1;
        const prefB = preferredSet.has(b.id) ? 0 : 1;
        if (prefA !== prefB) return prefA - prefB;
        const scoreDiff = scoreKeeperPriority(a) - scoreKeeperPriority(b);
        if (scoreDiff !== 0) return scoreDiff;
        if (a.lastModified !== b.lastModified) return a.lastModified - b.lastModified;
        const depthA = a.relativePath.split(/[\\/]/).length;
        const depthB = b.relativePath.split(/[\\/]/).length;
        if (depthA !== depthB) return depthA - depthB;
        return a.relativePath.localeCompare(b.relativePath);
      });

      const keeper = sorted[0];
      const groupAnalyzed: AnalyzedFile[] = sorted.map((item, idx) => ({
        ...item,
        extension: getExtension(item.name) || 'file',
        category: classifyFileCategory(item.name),
        status: idx === 0 ? 'keeper' : 'duplicate',
        groupId,
        groupCount: sorted.length,
        keeperPath: keeper.relativePath,
      }));

      analyzed.push(...groupAnalyzed);
      groups.push({
        groupId,
        hash: keeper.hash,
        fileName: keeper.name,
        fileSizeBytes: keeper.sizeBytes,
        reclaimableBytes: keeper.sizeBytes * (sorted.length - 1),
        files: groupAnalyzed,
      });
    } else {
      const item = bucket[0];
      analyzed.push({
        ...item,
        extension: getExtension(item.name) || 'file',
        category: classifyFileCategory(item.name),
        status: item.sizeBytes >= LARGE_FILE_THRESHOLD_BYTES ? 'large' : 'unique',
        groupId: null,
        groupCount: 1,
        keeperPath: null,
      });
    }
  }

  // Sort groups by reclaimable bytes descending
  groups.sort((a, b) => b.reclaimableBytes - a.reclaimableBytes);

  const totalBytes = analyzed.reduce((s, f) => s + f.sizeBytes, 0);
  const duplicateFiles = analyzed.filter((f) => f.status === 'duplicate');
  const reclaimableBytes = duplicateFiles.reduce((s, f) => s + f.sizeBytes, 0);
  const largeFileCount = analyzed.filter((f) => f.sizeBytes >= LARGE_FILE_THRESHOLD_BYTES).length;

  const catTotals: Record<FileCategory, { count: number; bytes: number }> = {
    images: { count: 0, bytes: 0 },
    videos: { count: 0, bytes: 0 },
    apps: { count: 0, bytes: 0 },
    archives: { count: 0, bytes: 0 },
    audio: { count: 0, bytes: 0 },
    other: { count: 0, bytes: 0 },
  };
  for (const f of analyzed) {
    catTotals[f.category].count += 1;
    catTotals[f.category].bytes += f.sizeBytes;
  }

  const categories: CategoryBreakdownItem[] = (Object.keys(catTotals) as FileCategory[])
    .map((cat) => ({
      category: cat,
      label: CATEGORY_LABELS[cat],
      count: catTotals[cat].count,
      bytes: catTotals[cat].bytes,
      percent: totalBytes > 0 ? Number(((catTotals[cat].bytes / totalBytes) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  return {
    sourceLabel: options.sourceLabel,
    isRealScan: options.isRealScan,
    scannedAt: new Date().toISOString(),
    files: analyzed,
    groups,
    totalFiles: analyzed.length,
    totalBytes,
    duplicateFileCount: duplicateFiles.length,
    duplicateGroupCount: groups.length,
    reclaimableBytes,
    largeFileCount,
    categories,
  };
}

function escapePsSingle(val: string): string {
  return val.replace(/'/g, "''");
}

/**
 * Generates a safe Windows PowerShell cleanup script that ONLY touches explicitly
 * selected relative paths, either sending them to the Windows Recycle Bin or moving
 * them to an isolated _EYE_DECIDE_QUARANTINE review folder. Never uses permanent rm -rf.
 */
export function generateSafeCleanupScript(
  filesToSweep: AnalyzedFile[],
  baseFolderHint: string,
  mode: SweepMode
): string {
  const cleanHint = baseFolderHint.trim().replace(/[\\/]+$/, '') || 'C:\\Users\\ThinkPad\\Downloads';
  const relPaths = filesToSweep.map((f) => f.relativePath.replace(/\//g, '\\'));

  const lines: string[] = [
    '# Eye Decide — Safe Duplicate Sweep Script',
    `# Mode: ${mode === 'recycle' ? 'Move to Windows Recycle Bin (recoverable)' : 'Move to _EYE_DECIDE_QUARANTINE folder (reviewable)'}`,
    `# Files queued: ${relPaths.length}`,
    'param(',
    `    [string]$TargetRoot = '${escapePsSingle(cleanHint)}'`,
    ')',
    '',
    "$ErrorActionPreference = 'Stop'",
    'if (-not (Test-Path -LiteralPath $TargetRoot)) {',
    '    Write-Host "Folder not found: $TargetRoot" -ForegroundColor Red',
    '    Write-Host "Pass your actual parent folder with: .\\Sweep-Duplicates.ps1 -TargetRoot \'C:\\path\\to\\folder\'" -ForegroundColor Yellow',
    '    exit 1',
    '}',
    '',
  ];

  if (mode === 'recycle') {
    lines.push('Add-Type -AssemblyName Microsoft.VisualBasic');
  } else {
    lines.push(
      '$Quarantine = Join-Path $TargetRoot "_EYE_DECIDE_QUARANTINE"',
      'New-Item -ItemType Directory -Path $Quarantine -Force | Out-Null'
    );
  }

  lines.push('', '$Queue = @(');
  relPaths.forEach((rel, idx) => {
    const comma = idx < relPaths.length - 1 ? ',' : '';
    lines.push(`    '${escapePsSingle(rel)}'${comma}`);
  });
  lines.push(')', '', '$Moved = 0', 'foreach ($rel in $Queue) {', '    $full = Join-Path $TargetRoot $rel', '    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {', '        Write-Host ("  [SKIP] Not found: " + $rel) -ForegroundColor DarkGray', '        continue', '    }');

  if (mode === 'recycle') {
    lines.push(
      "    [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($full, 'OnlyErrorDialogs', 'SendToRecycleBin')",
      '    Write-Host ("  [RECYCLED] " + $rel) -ForegroundColor Green'
    );
  } else {
    lines.push(
      '    $dest = Join-Path $Quarantine $rel',
      '    $destDir = Split-Path -Parent $dest',
      '    New-Item -ItemType Directory -Path $destDir -Force | Out-Null',
      '    Move-Item -LiteralPath $full -Destination $dest -Force',
      '    Write-Host ("  [QUARANTINED] " + $rel) -ForegroundColor Green'
    );
  }

  lines.push(
    '    $Moved++',
    '}',
    '',
    'Write-Host ""',
    `Write-Host ("Eye Decide sweep complete: $Moved / ${relPaths.length} files processed.") -ForegroundColor Green`,
    ''
  );

  return lines.join('\r\n');
}

export function generateSweepLauncherCmd(): string {
  return [
    '@echo off',
    'title Eye Decide - Safe Duplicate Sweep',
    'cd /d "%~dp0"',
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Sweep-Duplicates.ps1"',
    'echo.',
    'pause',
    '',
  ].join('\r\n');
}

/**
 * Two-pass size pre-filter for 8GB RAM laptops: returns the set of indexes whose
 * exact byte size appears at least twice (only those files need SHA-256 hashing).
 */
export function identifyDuplicateSizeCandidateIndexes(sizes: readonly number[]): Set<number> {
  const counts = new Map<number, number>();
  for (const sz of sizes) {
    counts.set(sz, (counts.get(sz) ?? 0) + 1);
  }
  const candidates = new Set<number>();
  for (let i = 0; i < sizes.length; i++) {
    if ((counts.get(sizes[i]) ?? 0) > 1) {
      candidates.add(i);
    }
  }
  return candidates;
}

/**
 * Computes a fast SHA-256 hex digest in the browser (or partial head+tail+size hash
 * for huge >20MB video files so an 8GB RAM ThinkPad stays snappy).
 */
export async function hashBrowserFile(file: File): Promise<string> {
  const MAX_FULL_HASH_BYTES = 20 * 1024 * 1024; // 20 MB
  let buffer: ArrayBuffer;

  if (file.size <= MAX_FULL_HASH_BYTES) {
    buffer = await file.arrayBuffer();
  } else {
    const chunkSize = 2 * 1024 * 1024;
    const head = await file.slice(0, chunkSize).arrayBuffer();
    const tail = await file.slice(Math.max(0, file.size - chunkSize), file.size).arrayBuffer();
    const sizeBytes = new TextEncoder().encode(`size:${file.size}`);
    const combined = new Uint8Array(head.byteLength + tail.byteLength + sizeBytes.byteLength);
    combined.set(new Uint8Array(head), 0);
    combined.set(new Uint8Array(tail), head.byteLength);
    combined.set(sizeBytes, head.byteLength + tail.byteLength);
    buffer = combined.buffer;
  }

  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 8; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

