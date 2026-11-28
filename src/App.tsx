import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Files,
  FolderTree,
  HardDrive,
  Menu,
  Palette,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { DuplicateCleanerView } from './components/DuplicateCleanerView';
import { FolderTreeView } from './components/FolderTreeView';
import { GoatEyeMark } from './components/GoatEyeMark';
import { IconStudioView } from './components/IconStudioView';
import { StorageOverviewView } from './components/StorageOverviewView';
import { SweepConfirmModal } from './components/SweepConfirmModal';
import {
  PRESET_ICONS,
  SAMPLE_DUPLICATE_SCANS,
  TREE_TEMPLATES,
} from './data/eyeDecideTemplates';
import type {
  AnalyzedFile,
  FolderNode,
  IconConfig,
  NamingStyle,
  ScannedFileInput,
  SweepHistoryEntry,
  SweepMode,
} from './types/eyedecide';
import {
  analyzeFilesForDuplicates,
  formatBytes,
  hashBrowserFile,
  identifyDuplicateSizeCandidateIndexes,
} from './utils/duplicateEngine';
import {
  addChildFolder,
  applyIconToRoots,
  collectUniqueIcons,
  deleteFolderNode,
  findFolderById,
  flattenTree,
  moveFolderSibling,
  updateFolderNode,
} from './utils/treeEngine';
import { exportFolderBuilderZip } from './utils/treeExport';

type NavTab = 'tree' | 'icons' | 'duplicates' | 'storage';

const VALID_TABS: NavTab[] = ['tree', 'icons', 'duplicates', 'storage'];
const TAB_KEY = 'eyedecide.activeTab';
const TREE_STATE_KEY = 'eyedecide.treeState.v1';
const ICON_PRESETS_KEY = 'eyedecide.iconPresets.v1';
const SCAN_STATE_KEY = 'eyedecide.scanState.v1';

interface StoredTreeState {
  templateId: string;
  rootPath: string;
  namingStyle: NamingStyle;
  folders: FolderNode[];
}

interface StoredScanState {
  sourceId: string;
  sourceLabel: string;
  basePathHint: string;
  isRealScan: boolean;
  files: ScannedFileInput[];
  preferredKeeperIds?: string[];
  history: SweepHistoryEntry[];
}

function readInitialTab(): NavTab {
  try {
    const saved = sessionStorage.getItem(TAB_KEY);
    if (saved && VALID_TABS.includes(saved as NavTab)) return saved as NavTab;
  } catch {
    // ignore
  }
  return 'tree';
}

function readInitialTreeState(): StoredTreeState {
  try {
    const raw = localStorage.getItem(TREE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredTreeState;
      if (parsed && Array.isArray(parsed.folders) && parsed.folders.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback below
  }
  const tpl = TREE_TEMPLATES[0];
  return {
    templateId: tpl.id,
    rootPath: tpl.defaultRootPath,
    namingStyle: tpl.namingStyle,
    folders: tpl.folders,
  };
}

function readInitialScanState(): StoredScanState {
  try {
    const raw = localStorage.getItem(SCAN_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredScanState;
      if (parsed && Array.isArray(parsed.files)) {
        return parsed;
      }
    }
  } catch {
    // fallback below
  }
  const sample = SAMPLE_DUPLICATE_SCANS[0];
  return {
    sourceId: sample.id,
    sourceLabel: sample.name,
    basePathHint: sample.basePathHint,
    isRealScan: false,
    files: sample.files,
    history: [],
  };
}

function readInitialPresets(): IconConfig[] {
  try {
    const raw = localStorage.getItem(ICON_PRESETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as IconConfig[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback below
  }
  return PRESET_ICONS;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(readInitialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [treeState, setTreeState] = useState<StoredTreeState>(readInitialTreeState);
  const [treeHistory, setTreeHistory] = useState<StoredTreeState[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>(
    () => readInitialTreeState().folders[0]?.id ?? ''
  );
  const [savedIconPresets, setSavedIconPresets] = useState<IconConfig[]>(readInitialPresets);

  const [scanState, setScanState] = useState<StoredScanState>(readInitialScanState);
  const [isScanningLocal, setIsScanningLocal] = useState(false);
  const [scanProgress, setScanProgress] = useState<{
    current: number;
    total: number;
    stage?: string;
  } | null>(null);
  const [pendingSweepFiles, setPendingSweepFiles] = useState<AnalyzedFile[] | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [isSidebarExporting, setIsSidebarExporting] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(TAB_KEY, activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);

  useEffect(() => {
    try {
      localStorage.setItem(TREE_STATE_KEY, JSON.stringify(treeState));
    } catch {
      // ignore
    }
  }, [treeState]);

  useEffect(() => {
    try {
      localStorage.setItem(ICON_PRESETS_KEY, JSON.stringify(savedIconPresets));
    } catch {
      // ignore
    }
  }, [savedIconPresets]);

  useEffect(() => {
    try {
      localStorage.setItem(
        SCAN_STATE_KEY,
        JSON.stringify({
          ...scanState,
          history: scanState.history.slice(0, 4),
        })
      );
    } catch {
      // ignore
    }
  }, [scanState]);

  const flatFolders = useMemo(
    () => flattenTree(treeState.folders, treeState.rootPath, treeState.namingStyle),
    [treeState]
  );

  const uniqueIcons = useMemo(() => collectUniqueIcons(treeState.folders), [treeState.folders]);

  const selectedFolder = useMemo(() => {
    return (
      flatFolders.find((f) => f.id === selectedFolderId) ??
      flatFolders[0] ??
      null
    );
  }, [flatFolders, selectedFolderId]);

  const duplicateReport = useMemo(
    () =>
      analyzeFilesForDuplicates(scanState.files, {
        sourceLabel: scanState.sourceLabel,
        isRealScan: scanState.isRealScan,
        preferredKeeperIds: scanState.preferredKeeperIds ?? [],
      }),
    [scanState.files, scanState.sourceLabel, scanState.isRealScan, scanState.preferredKeeperIds]
  );

  const duplicateFiles = useMemo(
    () => duplicateReport.files.filter((f) => f.status === 'duplicate'),
    [duplicateReport.files]
  );

  const pushTreeHistory = (snapshot: StoredTreeState) => {
    setTreeHistory((prev) => [snapshot, ...prev].slice(0, 15));
  };

  const handleUndoTree = () => {
    setTreeHistory((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;
      setTreeState(latest);
      return rest;
    });
  };

  const handleLoadTemplate = (templateId: string) => {
    const tpl = TREE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    pushTreeHistory(treeState);
    setTreeState({
      templateId: tpl.id,
      rootPath: tpl.defaultRootPath,
      namingStyle: tpl.namingStyle,
      folders: tpl.folders,
    });
    setSelectedFolderId(tpl.folders[0]?.id ?? '');
  };

  const handleAddFolder = (parentId: string | null, name: string, note: string) => {
    pushTreeHistory(treeState);
    const parentNode = parentId ? findFolderById(treeState.folders, parentId) : null;
    const newId = `f-${Date.now()}`;
    const newNode: FolderNode = {
      id: newId,
      name,
      note,
      icon: parentNode
        ? { ...parentNode.icon, id: `ico-${newId}` }
        : {
            id: `ico-${newId}`,
            label: 'Goat Eye Coral',
            shape: 'goat-emblem',
            motif: 'goat-eye',
            accent: 'coral',
            opacity: 0.48,
            ringStyle: 'layered',
          },
      children: [],
    };
    setTreeState((prev) => ({
      ...prev,
      folders: addChildFolder(prev.folders, parentId, newNode),
    }));
    setSelectedFolderId(newId);
  };

  const handleUpdateFolder = (
    id: string,
    patch: { name?: string; note?: string; icon?: IconConfig }
  ) => {
    if (patch.icon !== undefined) {
      pushTreeHistory(treeState);
    }
    setTreeState((prev) => ({
      ...prev,
      folders: updateFolderNode(prev.folders, id, (node) => ({
        ...node,
        name: patch.name !== undefined ? patch.name : node.name,
        note: patch.note !== undefined ? patch.note : node.note,
        icon: patch.icon !== undefined ? patch.icon : node.icon,
      })),
    }));
  };

  const handleMoveFolder = (id: string, direction: 'up' | 'down') => {
    const nextFolders = moveFolderSibling(treeState.folders, id, direction);
    if (nextFolders === treeState.folders) return;
    pushTreeHistory(treeState);
    setTreeState((prev) => ({ ...prev, folders: nextFolders }));
  };

  const handleApplyIconToAllRoots = (icon: IconConfig) => {
    pushTreeHistory(treeState);
    setTreeState((prev) => ({
      ...prev,
      folders: applyIconToRoots(prev.folders, icon),
    }));
  };

  const handleDeleteFolder = (id: string) => {
    pushTreeHistory(treeState);
    setTreeState((prev) => {
      const nextFolders = deleteFolderNode(prev.folders, id);
      return { ...prev, folders: nextFolders };
    });
  };

  const handleScanLocalFiles = async (fileList: FileList) => {
    const arr = Array.from(fileList);
    if (arr.length === 0) return;
    setIsScanningLocal(true);
    setScanProgress({ current: 0, total: arr.length, stage: 'Indexing' });
    setBannerDismissed(false);

    const firstRel = (arr[0] as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const topFolder = firstRel.split('/')[0] || 'Selected Folder';

    // Two-pass 8GB-RAM optimization: only SHA-256 hash files that share an exact byte size
    const candidateIndexes = identifyDuplicateSizeCandidateIndexes(arr.map((f) => f.size));
    const hashTotal = Math.max(1, candidateIndexes.size);
    let hashedSoFar = 0;

    const results: ScannedFileInput[] = [];
    for (let i = 0; i < arr.length; i++) {
      const file = arr[i];
      const rel =
        ((file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name).replace(
          /\//g,
          '\\'
        );
      const lastSlash = rel.lastIndexOf('\\');
      const folder = lastSlash > 0 ? rel.slice(0, lastSlash) : '(root)';

      let hash: string;
      if (candidateIndexes.has(i)) {
        hash = await hashBrowserFile(file);
        hashedSoFar += 1;
        if (hashedSoFar % 4 === 0 || hashedSoFar === candidateIndexes.size) {
          setScanProgress({ current: hashedSoFar, total: hashTotal, stage: 'Hashing' });
        }
      } else {
        hash = `uniq${file.size.toString(16)}${i.toString(16)}`.slice(0, 16);
      }

      results.push({
        id: `local-${i}-${file.lastModified}-${file.size}`,
        name: file.name,
        relativePath: rel,
        folder,
        sizeBytes: file.size,
        lastModified: file.lastModified,
        hash,
      });
    }

    setScanState({
      sourceId: `local:${topFolder}`,
      sourceLabel: `Local Folder (${topFolder})`,
      basePathHint: `C:\\Users\\ThinkPad\\${topFolder}`,
      isRealScan: true,
      files: results,
      preferredKeeperIds: [],
      history: [],
    });
    setIsScanningLocal(false);
    setScanProgress(null);
  };

  const handleLoadSampleScan = (sampleId: string) => {
    const sample = SAMPLE_DUPLICATE_SCANS.find((s) => s.id === sampleId);
    if (!sample) return;
    setBannerDismissed(false);
    setScanState({
      sourceId: sample.id,
      sourceLabel: sample.name,
      basePathHint: sample.basePathHint,
      isRealScan: false,
      files: sample.files,
      preferredKeeperIds: [],
      history: [],
    });
  };

  const handlePromoteKeeper = (file: AnalyzedFile) => {
    const group = duplicateReport.groups.find((g) => g.groupId === file.groupId);
    const peerIds = new Set(group ? group.files.map((f) => f.id) : []);
    setScanState((prev) => {
      const filtered = (prev.preferredKeeperIds ?? []).filter((id) => !peerIds.has(id));
      return {
        ...prev,
        preferredKeeperIds: [...filtered, file.id],
      };
    });
  };

  const handleConfirmSweep = (files: AnalyzedFile[], mode: SweepMode, _script: string) => {
    const sweepIds = new Set(files.map((f) => f.id));
    const entry: SweepHistoryEntry = {
      id: `${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
      mode,
      sweptIds: files.map((f) => f.id),
      sweptPaths: files.map((f) => f.relativePath),
      reclaimedBytes: files.reduce((s, f) => s + f.sizeBytes, 0),
      previousFiles: scanState.files,
    };

    setScanState((prev) => ({
      ...prev,
      files: prev.files.filter((f) => !sweepIds.has(f.id)),
      history: [entry, ...prev.history],
    }));
    setBannerDismissed(false);
    setPendingSweepFiles(null);
  };

  const handleUndoLastSweep = () => {
    const [latest, ...rest] = scanState.history;
    if (!latest) return;
    setScanState((prev) => ({
      ...prev,
      files: latest.previousFiles,
      history: rest,
    }));
  };

  const handleQuickExportZip = async () => {
    setIsSidebarExporting(true);
    try {
      await exportFolderBuilderZip(
        treeState.folders,
        treeState.rootPath,
        treeState.namingStyle
      );
    } finally {
      setIsSidebarExporting(false);
    }
  };

  const latestSweep = scanState.history[0] ?? null;

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'tree',
      label: 'Folder Tree',
      icon: <FolderTree className="h-4 w-4" aria-hidden="true" />,
      badge: flatFolders.length,
    },
    {
      id: 'icons',
      label: 'Icon Studio',
      icon: <Palette className="h-4 w-4" aria-hidden="true" />,
      badge: savedIconPresets.length,
    },
    {
      id: 'duplicates',
      label: 'Duplicate Cleaner',
      icon: <Files className="h-4 w-4" aria-hidden="true" />,
      badge: duplicateReport.duplicateFileCount > 0 ? duplicateReport.duplicateFileCount : undefined,
    },
    {
      id: 'storage',
      label: 'Storage Overview',
      icon: <HardDrive className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  const activeTabLabel = navItems.find((n) => n.id === activeTab)?.label ?? 'Folder Tree';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-black text-zinc-100 flex">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/80 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sticky Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950 lg:sticky lg:top-0 lg:h-screen lg:flex ${
          mobileMenuOpen ? 'flex' : 'hidden'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-zinc-800 px-5">
          <div className="flex items-center gap-2.5">
            <GoatEyeMark className="h-9 w-9 shrink-0" accent="coral" opacity={0.5} />
            <span className="font-display text-lg font-bold tracking-tight text-coral-400 whitespace-nowrap">
              Eye Decide
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto space-y-1 p-3">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-coral-950/70 text-zinc-100 border border-coral-700/60'
                    : 'text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-200 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className={isActive ? 'text-coral-400' : 'text-zinc-500'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      item.id === 'duplicates' ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-zinc-800 p-4 space-y-2.5">
          <div>
            <div className="text-[11px] font-medium text-zinc-500">Active Tree Root</div>
            <div className="mt-1 font-mono text-xs font-semibold text-zinc-100 truncate">
              {treeState.rootPath}
            </div>
            <div className="mt-0.5 text-xs text-zinc-400 tabular-nums">
              {flatFolders.length} folders · {uniqueIcons.length} .ico icons
            </div>
          </div>

          <button
            type="button"
            onClick={handleQuickExportZip}
            disabled={isSidebarExporting}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-coral-600/70 hover:text-coral-300 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{isSidebarExporting ? 'Packing .zip...' : 'Download Tree Builder (.zip)'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col bg-black">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-6 border-b border-zinc-800 bg-black/95 px-4 sm:px-6 backdrop-blur">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-300 hover:bg-zinc-900 lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="hidden md:inline font-mono text-xs text-coral-400 whitespace-nowrap">
                EYE DECIDE
              </span>
              <span className="hidden md:inline text-zinc-700" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-sm sm:text-base font-semibold text-zinc-100 whitespace-nowrap truncate">
                {activeTabLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {duplicateFiles.length > 0 ? (
              <button
                type="button"
                onClick={() => setPendingSweepFiles(duplicateFiles)}
                aria-label={`Sweep Duplicates (${duplicateFiles.length})`}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 sm:px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Sweep ({duplicateFiles.length})</span>
                <span className="hidden sm:inline">
                  Sweep Duplicates ({duplicateFiles.length})
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('duplicates')}
                className="inline-flex items-center gap-2 rounded-lg bg-coral-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-coral-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Files className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Scan Folder</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-[1320px] flex-1 space-y-5 p-4 sm:p-6">
          {/* Quick-Switch Context Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3">
            {activeTab === 'tree' || activeTab === 'icons' ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span className="font-medium text-zinc-200">Templates:</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {flatFolders.length} folders
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {TREE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleLoadTemplate(tpl.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        treeState.templateId === tpl.id
                          ? 'border-coral-500/70 bg-coral-950/60 text-coral-300'
                          : 'border-zinc-800 bg-black text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span className="font-medium text-zinc-200">Scan Source:</span>
                  <span>{duplicateReport.sourceLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {formatBytes(duplicateReport.reclaimableBytes)} reclaimable
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {SAMPLE_DUPLICATE_SCANS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleLoadSampleScan(sample.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        scanState.sourceId === sample.id
                          ? 'border-coral-500/70 bg-coral-950/60 text-coral-300'
                          : 'border-zinc-800 bg-black text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      {sample.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Undoable Sweep Banner */}
          {latestSweep && !bannerDismissed && (
            <div
              data-testid="sweep-success-banner"
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-coral-500/40 bg-coral-950/40 px-5 py-3.5"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-coral-400"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-sm font-semibold text-coral-200">
                    Swept {latestSweep.sweptIds.length}{' '}
                    {latestSweep.sweptIds.length === 1 ? 'file' : 'files'} ({latestSweep.mode}) at{' '}
                    <span className="font-mono">{latestSweep.timestamp}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-coral-300/80 tabular-nums">
                    Reclaimed {formatBytes(latestSweep.reclaimedBytes)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleUndoLastSweep}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-black px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-900 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Undo Sweep</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  aria-label="Dismiss sweep banner"
                  className="rounded-lg p-1 text-coral-300/70 hover:bg-black/50 hover:text-coral-200 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'tree' && (
            <FolderTreeView
              folders={treeState.folders}
              rootPath={treeState.rootPath}
              namingStyle={treeState.namingStyle}
              selectedFolderId={selectedFolder?.id ?? ''}
              canUndoTree={treeHistory.length > 0}
              onSelectFolder={setSelectedFolderId}
              onChangeRootPath={(nextPath) =>
                setTreeState((prev) => ({ ...prev, rootPath: nextPath }))
              }
              onChangeNamingStyle={(nextStyle) =>
                setTreeState((prev) => ({ ...prev, namingStyle: nextStyle }))
              }
              onAddFolder={handleAddFolder}
              onUpdateFolder={handleUpdateFolder}
              onMoveFolder={handleMoveFolder}
              onDeleteFolder={handleDeleteFolder}
              onUndoTree={handleUndoTree}
              onOpenIconStudio={() => setActiveTab('icons')}
            />
          )}

          {activeTab === 'icons' && (
            <IconStudioView
              folders={flatFolders}
              selectedFolderId={selectedFolder?.id ?? ''}
              selectedFolderName={selectedFolder?.formattedName ?? 'Selected Folder'}
              initialIcon={selectedFolder?.icon ?? PRESET_ICONS[0]}
              savedPresets={savedIconPresets}
              onSelectFolder={setSelectedFolderId}
              onApplyToSelectedFolder={(icon) => {
                if (selectedFolder) {
                  handleUpdateFolder(selectedFolder.id, { icon });
                }
              }}
              onApplyToAllRoots={handleApplyIconToAllRoots}
              onSavePreset={(preset) => setSavedIconPresets((prev) => [preset, ...prev])}
              onDeletePreset={(id) =>
                setSavedIconPresets((prev) => prev.filter((p) => p.id !== id))
              }
            />
          )}

          {activeTab === 'duplicates' && (
            <DuplicateCleanerView
              report={duplicateReport}
              isScanningLocal={isScanningLocal}
              scanProgress={scanProgress}
              onScanLocalFiles={handleScanLocalFiles}
              onRequestSweep={(files) => setPendingSweepFiles(files)}
              onPromoteKeeper={handlePromoteKeeper}
            />
          )}

          {activeTab === 'storage' && (
            <StorageOverviewView
              report={duplicateReport}
              folderCount={flatFolders.length}
              iconCount={uniqueIcons.length}
              onJumpToDuplicates={() => setActiveTab('duplicates')}
              onJumpToTree={() => setActiveTab('tree')}
              onRequestSweep={(files) => setPendingSweepFiles(files)}
            />
          )}
        </main>
      </div>

      <SweepConfirmModal
        isOpen={pendingSweepFiles !== null}
        filesToSweep={pendingSweepFiles ?? []}
        basePathHint={scanState.basePathHint}
        onClose={() => setPendingSweepFiles(null)}
        onConfirmSweep={handleConfirmSweep}
      />
    </div>
  );
}
