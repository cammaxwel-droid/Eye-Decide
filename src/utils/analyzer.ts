import type {
  AnalyzedPackage,
  DependencyScope,
  PackageManager,
  PackageStatus,
  ProjectSummary,
  RiskLevel,
  ScanReport,
} from '../types/optimizer';

export interface PackageMetadataFootprint {
  gzipKb: number;
  diskMb: number;
  installTimeMs: number;
  transitiveDeps: number;
  alternative?: string;
  redundantWith?: string[];
  isToolchainImplicit?: boolean;
  toolchainNote?: string;
}

export const KNOWN_PACKAGE_PROFILES: Record<string, PackageMetadataFootprint> = {
  react: { gzipKb: 42.5, diskMb: 4.2, installTimeMs: 420, transitiveDeps: 3 },
  'react-dom': { gzipKb: 130.4, diskMb: 6.8, installTimeMs: 560, transitiveDeps: 4 },
  next: { gzipKb: 310.0, diskMb: 96.4, installTimeMs: 4200, transitiveDeps: 42 },
  vite: { gzipKb: 0, diskMb: 38.2, installTimeMs: 1850, transitiveDeps: 16, isToolchainImplicit: true, toolchainNote: 'Build tool invoked via npm scripts' },
  '@vitejs/plugin-react': { gzipKb: 0, diskMb: 3.1, installTimeMs: 390, transitiveDeps: 8, isToolchainImplicit: true, toolchainNote: 'Referenced in vite.config.ts' },
  '@tailwindcss/vite': { gzipKb: 0, diskMb: 12.4, installTimeMs: 680, transitiveDeps: 11, isToolchainImplicit: true, toolchainNote: 'CSS compiler plugin' },
  tailwindcss: { gzipKb: 0, diskMb: 18.6, installTimeMs: 840, transitiveDeps: 14, isToolchainImplicit: true, toolchainNote: 'Stylesheet compiler' },
  autoprefixer: { gzipKb: 0, diskMb: 4.5, installTimeMs: 310, transitiveDeps: 7 },
  typescript: { gzipKb: 0, diskMb: 32.8, installTimeMs: 1400, transitiveDeps: 0, isToolchainImplicit: true, toolchainNote: 'TypeScript compiler binary (tsc)' },
  tsx: { gzipKb: 0, diskMb: 9.2, installTimeMs: 520, transitiveDeps: 3, isToolchainImplicit: true, toolchainNote: 'Runtime TypeScript executor' },
  esbuild: { gzipKb: 0, diskMb: 14.1, installTimeMs: 610, transitiveDeps: 1, isToolchainImplicit: true, toolchainNote: 'Bundler binary' },
  express: { gzipKb: 64.2, diskMb: 8.7, installTimeMs: 740, transitiveDeps: 31 },
  dotenv: { gzipKb: 4.8, diskMb: 0.6, installTimeMs: 140, transitiveDeps: 0 },
  'lucide-react': { gzipKb: 24.6, diskMb: 19.4, installTimeMs: 720, transitiveDeps: 0 },
  motion: { gzipKb: 36.2, diskMb: 7.4, installTimeMs: 480, transitiveDeps: 2 },
  'framer-motion': { gzipKb: 48.9, diskMb: 9.8, installTimeMs: 620, transitiveDeps: 3, redundantWith: ['motion'], alternative: 'motion (lightweight v12 import)' },
  moment: { gzipKb: 72.4, diskMb: 18.9, installTimeMs: 920, transitiveDeps: 0, redundantWith: ['date-fns', 'dayjs', 'luxon'], alternative: 'dayjs (2 kB) or native Intl.DateTimeFormat' },
  'date-fns': { gzipKb: 22.1, diskMb: 14.2, installTimeMs: 690, transitiveDeps: 0 },
  dayjs: { gzipKb: 2.9, diskMb: 1.4, installTimeMs: 180, transitiveDeps: 0 },
  lodash: { gzipKb: 71.5, diskMb: 16.4, installTimeMs: 860, transitiveDeps: 0, redundantWith: ['lodash-es', 'ramda', 'underscore'], alternative: 'Native ES2022 Array/Object helpers or lodash-es' },
  'lodash-es': { gzipKb: 26.8, diskMb: 11.2, installTimeMs: 540, transitiveDeps: 0 },
  underscore: { gzipKb: 18.4, diskMb: 3.1, installTimeMs: 260, transitiveDeps: 0, redundantWith: ['lodash', 'lodash-es'], alternative: 'Native JavaScript methods' },
  axios: { gzipKb: 14.8, diskMb: 3.4, installTimeMs: 310, transitiveDeps: 3, redundantWith: ['ky', 'got', 'node-fetch'], alternative: 'Native fetch() API' },
  'node-fetch': { gzipKb: 8.2, diskMb: 1.9, installTimeMs: 220, transitiveDeps: 4, redundantWith: ['axios', 'undici'], alternative: 'Built-in Node.js global fetch()' },
  uuid: { gzipKb: 4.1, diskMb: 0.9, installTimeMs: 160, transitiveDeps: 0, redundantWith: ['nanoid'], alternative: 'Native crypto.randomUUID()' },
  nanoid: { gzipKb: 1.1, diskMb: 0.4, installTimeMs: 120, transitiveDeps: 0 },
  chalk: { gzipKb: 3.2, diskMb: 0.8, installTimeMs: 150, transitiveDeps: 2, redundantWith: ['picocolors', 'kleur'], alternative: 'picocolors (14x smaller) or Node util.styleText' },
  picocolors: { gzipKb: 0.6, diskMb: 0.1, installTimeMs: 90, transitiveDeps: 0 },
  jquery: { gzipKb: 31.2, diskMb: 4.6, installTimeMs: 340, transitiveDeps: 0, alternative: 'Native DOM querySelector APIs' },
  'cross-env': { gzipKb: 0, diskMb: 0.8, installTimeMs: 140, transitiveDeps: 1 },
  rimraf: { gzipKb: 0, diskMb: 2.4, installTimeMs: 260, transitiveDeps: 9, alternative: 'Native Node fs.rmSync({ recursive: true, force: true })' },
  '@google/genai': { gzipKb: 38.4, diskMb: 5.9, installTimeMs: 410, transitiveDeps: 6 },
  'left-pad': { gzipKb: 0.4, diskMb: 0.1, installTimeMs: 90, transitiveDeps: 0, alternative: 'Native String.prototype.padStart()' },
  request: { gzipKb: 52.0, diskMb: 22.8, installTimeMs: 1450, transitiveDeps: 47, alternative: 'Deprecated — use native fetch()' },
  bluebird: { gzipKb: 24.5, diskMb: 4.1, installTimeMs: 310, transitiveDeps: 0, alternative: 'Native ES Promises & async/await' },
  'classnames': { gzipKb: 0.9, diskMb: 0.2, installTimeMs: 110, transitiveDeps: 0, redundantWith: ['clsx'], alternative: 'clsx (smaller, faster)' },
  clsx: { gzipKb: 0.5, diskMb: 0.1, installTimeMs: 95, transitiveDeps: 0 },
  'prop-types': { gzipKb: 3.8, diskMb: 1.3, installTimeMs: 180, transitiveDeps: 3, alternative: 'TypeScript static interfaces' },
  'enzyme': { gzipKb: 0, diskMb: 28.4, installTimeMs: 1620, transitiveDeps: 39, alternative: '@testing-library/react' },
  'tslint': { gzipKb: 0, diskMb: 15.6, installTimeMs: 890, transitiveDeps: 21, alternative: 'Deprecated — use eslint or typescript-eslint' },
  '@types/node': { gzipKb: 0, diskMb: 6.4, installTimeMs: 320, transitiveDeps: 0, isToolchainImplicit: true, toolchainNote: 'Global Node type definitions' },
  '@types/react': { gzipKb: 0, diskMb: 3.8, installTimeMs: 240, transitiveDeps: 2, isToolchainImplicit: true, toolchainNote: 'JSX & React type definitions' },
  '@types/react-dom': { gzipKb: 0, diskMb: 0.8, installTimeMs: 130, transitiveDeps: 1, isToolchainImplicit: true, toolchainNote: 'ReactDOM type definitions' },
  '@types/express': { gzipKb: 0, diskMb: 1.2, installTimeMs: 150, transitiveDeps: 6, isToolchainImplicit: true, toolchainNote: 'Express middleware types' },
};

function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function getProfileForPackage(name: string, scope: DependencyScope): PackageMetadataFootprint {
  if (KNOWN_PACKAGE_PROFILES[name]) {
    return KNOWN_PACKAGE_PROFILES[name];
  }
  const h = deterministicHash(name);
  const isTypes = name.startsWith('@types/');
  const isDevOnly = scope === 'devDependencies';
  return {
    gzipKb: isTypes || isDevOnly ? 0 : Number(((h % 280) / 10 + 1.4).toFixed(1)),
    diskMb: Number(((h % 85) / 10 + 0.5).toFixed(1)),
    installTimeMs: 140 + (h % 620),
    transitiveDeps: h % 12,
    isToolchainImplicit: isTypes,
    toolchainNote: isTypes ? 'TypeScript ambient declaration package' : undefined,
  };
}

export interface ParsedPackageJson {
  name?: string;
  version?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

export interface ImportEvidenceMap {
  [packageName: string]: string[];
}

export function extractImportsFromSource(sourceText: string): string[] {
  const imports = new Set<string>();
  // Match ES module imports, exports from, dynamic imports, and CommonJS require
  const patterns = [
    /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g,
    /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];

  for (const regex of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(sourceText)) !== null) {
      const specifier = match[1];
      if (!specifier || specifier.startsWith('.') || specifier.startsWith('/') || specifier.startsWith('@/')) {
        continue;
      }
      if (specifier.startsWith('node:')) {
        continue;
      }
      // Normalize scoped packages (@scope/pkg/subpath -> @scope/pkg) and standard (pkg/subpath -> pkg)
      const parts = specifier.split('/');
      const pkgName = specifier.startsWith('@') && parts.length >= 2
        ? `${parts[0]}/${parts[1]}`
        : parts[0];
      imports.add(pkgName);
    }
  }
  return Array.from(imports);
}

export function analyzeManifest(
  rawPackageJson: string,
  importEvidence: ImportEvidenceMap,
  options?: {
    sourceLabel?: string;
    scannedFilesCount?: number;
    explicitUnusedHints?: string[];
  }
): ScanReport {
  let parsed: ParsedPackageJson;
  try {
    parsed = JSON.parse(rawPackageJson) as ParsedPackageJson;
  } catch {
    throw new Error('Invalid JSON in package.json. Verify syntax and trailing commas.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Manifest must be a valid JSON object.');
  }

  const scriptsJoined = Object.values(parsed.scripts ?? {}).join(' ');
  const allInstalledNames = new Set<string>([
    ...Object.keys(parsed.dependencies ?? {}),
    ...Object.keys(parsed.devDependencies ?? {}),
    ...Object.keys(parsed.optionalDependencies ?? {}),
  ]);

  const scopes: DependencyScope[] = ['dependencies', 'devDependencies', 'optionalDependencies'];
  const analyzed: AnalyzedPackage[] = [];

  for (const scope of scopes) {
    const record = parsed[scope] ?? {};
    for (const [name, version] of Object.entries(record)) {
      const profile = getProfileForPackage(name, scope);
      const directFiles = importEvidence[name] ?? [];
      const referencedInScripts =
        scriptsJoined.includes(name) ||
        (name === 'tsx' && /\btsx\b/.test(scriptsJoined)) ||
        (name === 'typescript' && /\btsc\b/.test(scriptsJoined)) ||
        (name === 'vite' && /\bvite\b/.test(scriptsJoined));

      const isExplicitHintUnused = options?.explicitUnusedHints?.includes(name) ?? false;
      const isTypePkgUsed =
        name.startsWith('@types/') &&
        (allInstalledNames.has(name.replace('@types/', '')) ||
          name === '@types/node' ||
          name === '@types/react' ||
          name === '@types/react-dom');

      const matchedFiles = [...directFiles];
      if (referencedInScripts && matchedFiles.length === 0) {
        matchedFiles.push('package.json (scripts)');
      }

      const importCount = matchedFiles.length;

      // Determine status & risk
      let status: PackageStatus = 'active';
      let risk: RiskLevel = 'safe';
      let reason = `${importCount} source ${importCount === 1 ? 'import' : 'imports'}.`;
      let beginnerNote = 'Actively imported — keep installed.';

      const conflictingSibling = profile.redundantWith?.find((sibling) => allInstalledNames.has(sibling));

      if (isExplicitHintUnused || (importCount === 0 && !profile.isToolchainImplicit && !isTypePkgUsed)) {
        status = 'unused';
        risk = 'safe';
        reason = '0 imports found in source files.';
        beginnerNote = 'Unused — safe to remove.';
      } else if (conflictingSibling) {
        status = 'redundant';
        risk = 'review';
        reason = `Overlaps with ${conflictingSibling}.`;
        beginnerNote = `Duplicates ${conflictingSibling} — standardize on one.`;
      } else if (profile.alternative && (name === 'moment' || name === 'lodash' || name === 'request' || name === 'jquery' || name === 'left-pad' || name === 'bluebird' || name === 'tslint' || name === 'prop-types')) {
        status = 'heavy-alt';
        risk = 'review';
        reason = `Heavy footprint (${profile.gzipKb > 0 ? `${profile.gzipKb} kB gzip` : `${profile.diskMb} MB disk`}).`;
        beginnerNote = `Replace with ${profile.alternative}.`;
      } else if (importCount === 0 && (profile.isToolchainImplicit || isTypePkgUsed)) {
        status = 'active';
        risk = 'caution';
        reason = profile.toolchainNote ?? 'Used by build or TypeScript toolchain.';
        beginnerNote = 'Used by build or TS compiler.';
      }

      analyzed.push({
        name,
        version,
        scope,
        status,
        risk,
        importCount,
        matchedFiles,
        gzipKb: profile.gzipKb,
        diskMb: profile.diskMb,
        installTimeMs: profile.installTimeMs,
        transitiveDeps: profile.transitiveDeps,
        reason,
        beginnerNote,
        recommendedAlternative: profile.alternative,
        savingsNote:
          status !== 'active'
            ? `Saves ${profile.diskMb.toFixed(1)} MB disk${profile.gzipKb > 0 ? ` · ${profile.gzipKb.toFixed(1)} kB gzip` : ''}`
            : undefined,
      });
    }
  }

  // Sort: unused first, then redundant, then heavy-alt, then active (by diskMb descending)
  const priority: Record<PackageStatus, number> = {
    unused: 0,
    redundant: 1,
    'heavy-alt': 2,
    active: 3,
  };
  analyzed.sort((a, b) => priority[a.status] - priority[b.status] || b.diskMb - a.diskMb);

  const summary = computeSummary(
    analyzed,
    parsed.name ?? 'untitled-project',
    parsed.version ?? '0.0.0',
    options?.sourceLabel ?? 'Workspace Scan',
    options?.scannedFilesCount ?? Object.values(importEvidence).flat().length
  );

  return {
    summary,
    packages: analyzed,
    rawPackageJson,
    timestamp: new Date().toISOString(),
  };
}

export function computeSummary(
  packages: AnalyzedPackage[],
  projectName: string,
  projectVersion: string,
  sourceLabel: string,
  scannedFilesCount: number
): ProjectSummary {
  const activeCount = packages.filter((p) => p.status === 'active').length;
  const unusedCount = packages.filter((p) => p.status === 'unused').length;
  const redundantCount = packages.filter((p) => p.status === 'redundant').length;
  const heavyAltCount = packages.filter((p) => p.status === 'heavy-alt').length;

  const removable = packages.filter((p) => p.status === 'unused' || p.status === 'redundant');
  const totalGzipKb = Number(packages.reduce((acc, p) => acc + p.gzipKb, 0).toFixed(1));
  const reclaimableGzipKb = Number(removable.reduce((acc, p) => acc + p.gzipKb, 0).toFixed(1));
  const totalDiskMb = Number(packages.reduce((acc, p) => acc + p.diskMb, 0).toFixed(1));
  const reclaimableDiskMb = Number(removable.reduce((acc, p) => acc + p.diskMb, 0).toFixed(1));
  const estimatedInstallSec = Number(
    (packages.reduce((acc, p) => acc + p.installTimeMs, 0) / 1000).toFixed(1)
  );
  const reclaimableInstallSec = Number(
    (removable.reduce((acc, p) => acc + p.installTimeMs, 0) / 1000).toFixed(1)
  );

  const bundleReductionPercent =
    totalGzipKb > 0 ? Number(((reclaimableGzipKb / totalGzipKb) * 100).toFixed(1)) : 0;

  return {
    projectName,
    projectVersion,
    sourceLabel,
    scannedFilesCount,
    totalPackages: packages.length,
    activeCount,
    unusedCount,
    redundantCount,
    heavyAltCount,
    removableCount: removable.length,
    totalGzipKb,
    reclaimableGzipKb,
    totalDiskMb,
    reclaimableDiskMb,
    estimatedInstallSec,
    reclaimableInstallSec,
    bundleReductionPercent,
  };
}

export function generateTerminalCommand(
  packageNames: string[],
  manager: PackageManager,
  options?: { dryRun?: boolean; pruneCache?: boolean }
): string {
  const unique = Array.from(new Set(packageNames.map((s) => s.trim()).filter(Boolean)));
  if (unique.length === 0) {
    return manager === 'npm'
      ? 'npm prune'
      : manager === 'pnpm'
      ? 'pnpm prune'
      : manager === 'yarn'
      ? 'yarn install --check-files'
      : 'bun pm cache rm';
  }

  const joined = unique.join(' ');
  const dryFlag = options?.dryRun ? ' --dry-run' : '';

  let cmd = '';
  switch (manager) {
    case 'npm':
      cmd = `npm uninstall ${joined}${dryFlag}`;
      break;
    case 'pnpm':
      cmd = `pnpm remove ${joined}${options?.dryRun ? ' --lockfile-only' : ''}`;
      break;
    case 'yarn':
      cmd = `yarn remove ${joined}`;
      break;
    case 'bun':
      cmd = `bun remove ${joined}`;
      break;
  }

  if (options?.pruneCache) {
    const pruneCmd =
      manager === 'npm'
        ? 'npm dedupe && npm prune'
        : manager === 'pnpm'
        ? 'pnpm store prune'
        : manager === 'yarn'
        ? 'yarn dedupe'
        : 'bun pm cache rm';
    return `${cmd} && ${pruneCmd}`;
  }

  return cmd;
}

export function buildCleanPackageJson(
  rawPackageJson: string,
  packagesToRemove: string[]
): { cleanedJson: string; removedCount: number } {
  const removeSet = new Set(packagesToRemove);
  const parsed = JSON.parse(rawPackageJson) as ParsedPackageJson;
  let removedCount = 0;

  for (const scope of ['dependencies', 'devDependencies', 'optionalDependencies'] as const) {
    const section = parsed[scope];
    if (!section) continue;
    for (const pkg of Object.keys(section)) {
      if (removeSet.has(pkg)) {
        delete section[pkg];
        removedCount++;
      }
    }
  }

  return {
    cleanedJson: JSON.stringify(parsed, null, 2) + '\n',
    removedCount,
  };
}
