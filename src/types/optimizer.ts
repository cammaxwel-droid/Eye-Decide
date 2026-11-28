export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';

export type DependencyScope = 'dependencies' | 'devDependencies' | 'optionalDependencies';

export type PackageStatus = 'active' | 'unused' | 'redundant' | 'heavy-alt';

export type RiskLevel = 'safe' | 'review' | 'caution';

export type SkillLevelMode = 'guided' | 'expert';

export type ToolboxRisk = 'CHECK' | 'LOCAL' | 'CHANGE' | 'RUN' | 'ADMIN';

export type ToolboxDrawer =
  | 'learning'
  | 'fun'
  | 'repair'
  | 'windows-apps'
  | 'projects'
  | 'packages'
  | 'node'
  | 'configuration'
  | 'python';

export interface SurekitTool {
  id: string;
  categoryNumber: number;
  categoryTitle: string;
  drawer: ToolboxDrawer;
  name: string;
  description: string;
  risk: ToolboxRisk;
  handler: string;
  requiresConfirmation: boolean;
  requiresInput?: {
    label: string;
    placeholder: string;
    defaultValue?: string;
    inputType?: 'text' | 'select';
    options?: string[];
  }[];
}

export type LastResultStatus =
  | 'Success'
  | 'Failed'
  | 'Error'
  | 'Cancelled'
  | 'Unavailable'
  | 'Returned';

export interface LastResultEntry {
  id: string;
  title: string;
  status: LastResultStatus;
  code: number | null;
  output: string;
  folder: string;
  time: string;
}

export type SavedTaskKind = 'npm' | 'python' | 'npx';

export interface SavedTaskEntry {
  id: string;
  name: string;
  project: string;
  kind: SavedTaskKind;
  target: string;
  packageName?: string;
  version?: string;
  arguments: string[];
}

export interface ConfigBackupEntry {
  id: string;
  target: string;
  summary: string;
  beforeContent: string;
  afterContent: string;
  beforeHash: string;
  afterHash: string;
  timestamp: string;
}

export interface AnalyzedPackage {
  name: string;
  version: string;
  scope: DependencyScope;
  status: PackageStatus;
  risk: RiskLevel;
  importCount: number;
  matchedFiles: string[];
  gzipKb: number;
  diskMb: number;
  installTimeMs: number;
  transitiveDeps: number;
  reason: string;
  beginnerNote: string;
  recommendedAlternative?: string;
  savingsNote?: string;
}

export interface ProjectSummary {
  projectName: string;
  projectVersion: string;
  sourceLabel: string;
  scannedFilesCount: number;
  totalPackages: number;
  activeCount: number;
  unusedCount: number;
  redundantCount: number;
  heavyAltCount: number;
  removableCount: number;
  totalGzipKb: number;
  reclaimableGzipKb: number;
  totalDiskMb: number;
  reclaimableDiskMb: number;
  estimatedInstallSec: number;
  reclaimableInstallSec: number;
  bundleReductionPercent: number;
}

export interface ScanReport {
  summary: ProjectSummary;
  packages: AnalyzedPackage[];
  rawPackageJson: string;
  timestamp: string;
}

export interface TelemetryPoint {
  timestamp: string;
  label: string;
  bundleLoadMs: number;
  resolveLatencyMs: number;
  heapUsedMb: number;
  treeShakeEfficiency: number;
  cacheHitRate: number;
}

export interface RemovalHistoryEntry {
  id: string;
  timestamp: string;
  removedNames: string[];
  reclaimedDiskMb: number;
  reclaimedGzipKb: number;
  reclaimedInstallSec: number;
  previousRawPackageJson: string;
  previousPackages: AnalyzedPackage[];
}

export interface TutorialStep {
  id: string;
  number: number;
  title: string;
  summary: string;
  command: string;
  expectedOutput: string;
  explanation: string;
  verificationHint: string;
}

export interface DocArticle {
  id: string;
  category: 'Setup & CLI' | 'Detection Engine' | 'Terminal Workflows' | 'CI & Automation';
  title: string;
  readTime: string;
  summary: string;
  sections: {
    heading: string;
    body: string;
    code?: string;
    codeLang?: string;
  }[];
}
