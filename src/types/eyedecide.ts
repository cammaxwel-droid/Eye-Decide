export type IconBaseShape = 'folder' | 'rounded-folder' | 'minimal-tab' | 'goat-emblem';

export type IconMotif =
  | 'goat-eye'
  | 'spark'
  | 'film'
  | 'gamepad'
  | 'vault'
  | 'archive'
  | 'music'
  | 'bolt'
  | 'star'
  | 'inbox'
  | 'code'
  | 'none';

export type IconAccent = 'coral' | 'emerald' | 'crimson' | 'white' | 'smoke';

export type IconRingStyle = 'layered' | 'thin' | 'glow';

export interface IconConfig {
  id: string;
  label: string;
  shape: IconBaseShape;
  motif: IconMotif;
  accent: IconAccent;
  opacity: number; // 0.25 to 0.90
  ringStyle: IconRingStyle;
}

export type NamingStyle =
  | 'original'
  | 'numbered'
  | 'bracketed'
  | 'kebab'
  | 'uppercase';

export interface FolderNode {
  id: string;
  name: string;
  note?: string;
  icon: IconConfig;
  children: FolderNode[];
}

export interface FlattenedFolder {
  index: number;
  code: string; // '001', '002', ...
  id: string;
  parentId: string | null;
  rootGroupId: string;
  rootGroupName: string;
  depth: number;
  rawName: string;
  formattedName: string;
  relativePath: string;
  fullPath: string;
  childCount: number;
  note: string;
  icon: IconConfig;
}

export interface TreeTemplate {
  id: string;
  name: string;
  subtitle: string;
  defaultRootPath: string;
  namingStyle: NamingStyle;
  folders: FolderNode[];
}

export type FileCategory = 'images' | 'videos' | 'apps' | 'archives' | 'audio' | 'other';

export type DuplicateStatus = 'keeper' | 'duplicate' | 'large' | 'unique';

export interface ScannedFileInput {
  id: string;
  name: string;
  relativePath: string;
  folder: string;
  sizeBytes: number;
  lastModified: number;
  hash: string;
}

export interface AnalyzedFile extends ScannedFileInput {
  extension: string;
  category: FileCategory;
  status: DuplicateStatus;
  groupId: string | null;
  groupCount: number;
  keeperPath: string | null;
}

export interface DuplicateGroup {
  groupId: string;
  hash: string;
  fileName: string;
  fileSizeBytes: number;
  reclaimableBytes: number;
  files: AnalyzedFile[];
}

export interface CategoryBreakdownItem {
  category: FileCategory;
  label: string;
  count: number;
  bytes: number;
  percent: number;
}

export interface DuplicateScanReport {
  sourceLabel: string;
  isRealScan: boolean;
  scannedAt: string;
  files: AnalyzedFile[];
  groups: DuplicateGroup[];
  totalFiles: number;
  totalBytes: number;
  duplicateFileCount: number;
  duplicateGroupCount: number;
  reclaimableBytes: number;
  largeFileCount: number;
  categories: CategoryBreakdownItem[];
}

export type SweepMode = 'recycle' | 'quarantine';

export interface SweepHistoryEntry {
  id: string;
  timestamp: string;
  mode: SweepMode;
  sweptIds: string[];
  sweptPaths: string[];
  reclaimedBytes: number;
  previousFiles: ScannedFileInput[];
}
