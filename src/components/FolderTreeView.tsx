import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  FolderPlus,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  FlattenedFolder,
  FolderNode,
  IconAccent,
  IconBaseShape,
  IconConfig,
  IconMotif,
  NamingStyle,
} from '../types/eyedecide';
import {
  collectUniqueIcons,
  flattenTree,
  generateWindowsTreeScript,
  getIconSlug,
  getSiblingMoveBounds,
  renderAsciiTree,
} from '../utils/treeEngine';
import { downloadSingleIcon, exportFolderBuilderZip } from '../utils/treeExport';
import { FolderIconPreview } from './GoatEyeMark';

interface FolderTreeViewProps {
  folders: FolderNode[];
  rootPath: string;
  namingStyle: NamingStyle;
  selectedFolderId: string;
  canUndoTree: boolean;
  onSelectFolder: (id: string) => void;
  onChangeRootPath: (path: string) => void;
  onChangeNamingStyle: (style: NamingStyle) => void;
  onAddFolder: (parentId: string | null, name: string, note: string) => void;
  onUpdateFolder: (id: string, patch: { name?: string; note?: string; icon?: IconConfig }) => void;
  onMoveFolder: (id: string, direction: 'up' | 'down') => void;
  onDeleteFolder: (id: string) => void;
  onUndoTree: () => void;
  onOpenIconStudio: () => void;
}

const NAMING_STYLES: { id: NamingStyle; label: string; example: string }[] = [
  { id: 'numbered', label: '01_Numbered', example: '01_AI_Art' },
  { id: 'bracketed', label: '[01] Tagged', example: '[01] AI Art' },
  { id: 'uppercase', label: 'UPPER_CASE', example: 'AI_ART' },
  { id: 'kebab', label: 'kebab-case', example: 'ai-art' },
  { id: 'original', label: 'Original', example: 'AI Art' },
];

const QUICK_MOTIFS: { id: IconMotif; label: string }[] = [
  { id: 'goat-eye', label: 'Goat Eye' },
  { id: 'spark', label: 'AI Spark' },
  { id: 'film', label: 'Video' },
  { id: 'gamepad', label: 'Games' },
  { id: 'vault', label: 'Vault' },
  { id: 'code', label: 'Code' },
  { id: 'music', label: 'Audio' },
  { id: 'archive', label: 'Archive' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'star', label: 'Star' },
];

const QUICK_ACCENTS: { id: IconAccent; label: string; dot: string }[] = [
  { id: 'coral', label: 'Coral', dot: 'bg-coral-400' },
  { id: 'emerald', label: 'Emerald', dot: 'bg-emerald-400' },
  { id: 'crimson', label: 'Crimson', dot: 'bg-red-400' },
  { id: 'white', label: 'White', dot: 'bg-zinc-100' },
  { id: 'smoke', label: 'Smoke', dot: 'bg-zinc-500' },
];

const QUICK_SHAPES: { id: IconBaseShape; label: string }[] = [
  { id: 'goat-emblem', label: 'Goat Emblem' },
  { id: 'rounded-folder', label: 'Rounded' },
  { id: 'folder', label: 'Classic' },
  { id: 'minimal-tab', label: 'Minimal' },
];

export const FolderTreeView: React.FC<FolderTreeViewProps> = ({
  folders,
  rootPath,
  namingStyle,
  selectedFolderId,
  canUndoTree,
  onSelectFolder,
  onChangeRootPath,
  onChangeNamingStyle,
  onAddFolder,
  onUpdateFolder,
  onMoveFolder,
  onDeleteFolder,
  onUndoTree,
  onOpenIconStudio,
}) => {
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [bottomTab, setBottomTab] = useState<'tree' | 'script' | 'icons'>('tree');
  const [copiedTab, setCopiedTab] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const [newFolderMode, setNewFolderMode] = useState<'root' | 'child' | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderNote, setNewFolderNote] = useState('');

  const searchRef = useRef<HTMLInputElement>(null);

  const flatFolders = useMemo(
    () => flattenTree(folders, rootPath, namingStyle),
    [folders, rootPath, namingStyle]
  );

  const rootGroups = useMemo(() => {
    return folders.map((root, idx) => {
      const members = flatFolders.filter((f) => f.rootGroupId === root.id);
      const formattedRoot = members[0]?.formattedName ?? root.name;
      return {
        id: root.id,
        label: formattedRoot,
        count: members.length,
        index: idx,
      };
    });
  }, [folders, flatFolders]);

  const filteredFolders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flatFolders.filter((f) => {
      if (groupFilter === 'goat' && f.icon.motif !== 'goat-eye' && f.icon.shape !== 'goat-emblem') {
        return false;
      } else if (groupFilter !== 'all' && groupFilter !== 'goat' && f.rootGroupId !== groupFilter) {
        return false;
      }
      if (!q) return true;
      return (
        f.code.includes(q) ||
        f.formattedName.toLowerCase().includes(q) ||
        f.rawName.toLowerCase().includes(q) ||
        f.relativePath.toLowerCase().includes(q) ||
        f.icon.motif.toLowerCase().includes(q) ||
        f.icon.accent.toLowerCase().includes(q)
      );
    });
  }, [flatFolders, groupFilter, search]);

  const selectedFolder: FlattenedFolder | null = useMemo(() => {
    return (
      filteredFolders.find((f) => f.id === selectedFolderId) ??
      flatFolders.find((f) => f.id === selectedFolderId) ??
      filteredFolders[0] ??
      null
    );
  }, [filteredFolders, flatFolders, selectedFolderId]);

  const uniqueIcons = useMemo(() => collectUniqueIcons(folders), [folders]);
  const asciiTree = useMemo(
    () => renderAsciiTree(folders, rootPath, namingStyle),
    [folders, rootPath, namingStyle]
  );
  const psScript = useMemo(
    () => generateWindowsTreeScript(folders, rootPath, namingStyle),
    [folders, rootPath, namingStyle]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === '/' && !inInput && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (newFolderMode) {
          setNewFolderMode(null);
        } else if (search) {
          setSearch('');
        }
      } else if (!inInput && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && filteredFolders.length > 0) {
        e.preventDefault();
        const currIdx = filteredFolders.findIndex((f) => f.id === selectedFolder?.id);
        const nextIdx =
          e.key === 'ArrowDown'
            ? (currIdx + 1) % filteredFolders.length
            : (currIdx - 1 + filteredFolders.length) % filteredFolders.length;
        onSelectFolder(filteredFolders[nextIdx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredFolders, newFolderMode, onSelectFolder, search, selectedFolder?.id]);

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const parentId = newFolderMode === 'child' && selectedFolder ? selectedFolder.id : null;
    onAddFolder(parentId, newFolderName.trim(), newFolderNote.trim());
    setNewFolderName('');
    setNewFolderNote('');
    setNewFolderMode(null);
  };

  const handleCopyPreview = async () => {
    const text = bottomTab === 'script' ? psScript : asciiTree;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTab(true);
      setTimeout(() => setCopiedTab(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadBuilderZip = async () => {
    setIsExportingZip(true);
    setExportStatus(null);
    try {
      const res = await exportFolderBuilderZip(folders, rootPath, namingStyle);
      setExportStatus(
        `Exported ${res.filename} (${res.folderCount} folders · ${res.iconCount} .ico files)`
      );
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'ZIP export failed');
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleDownloadDockIcon = async (icon: IconConfig) => {
    const filename = await downloadSingleIcon(icon, 'ico');
    setExportStatus(`Downloaded ${filename}`);
  };

  const moveBounds = useMemo(
    () => (selectedFolder ? getSiblingMoveBounds(folders, selectedFolder.id) : { canMoveUp: false, canMoveDown: false }),
    [folders, selectedFolder]
  );

  const goatCount = flatFolders.filter(
    (f) => f.icon.motif === 'goat-eye' || f.icon.shape === 'goat-emblem'
  ).length;

  return (
    <div className="space-y-4">
      {/* Header Banner (Same sharp cadence as Command Hub) */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-coral-400">
            EYE DECIDE
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
            <span>FOLDER ARCHITECT</span>
            <span aria-hidden="true">·</span>
            <span>PRESS / TO SEARCH</span>
            <span aria-hidden="true">·</span>
            <span>↑↓ TO BROWSE</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="font-mono text-xs tabular-nums">
            <span className="text-emerald-400 font-semibold">{flatFolders.length}</span>{' '}
            <span className="text-zinc-400">FOLDERS</span>
            <span className="mx-2 text-zinc-700">/</span>
            <span className="text-coral-400 font-semibold">{uniqueIcons.length}</span>{' '}
            <span className="text-zinc-400">.ICO ICONS</span>
          </div>
          {canUndoTree && (
            <button
              type="button"
              onClick={onUndoTree}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-black px-3 py-2 text-xs font-medium text-zinc-200 hover:border-coral-600/70 hover:text-coral-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadBuilderZip}
            disabled={isExportingZip || flatFolders.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-coral-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-coral-500 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isExportingZip ? 'Packing .ico ZIP...' : 'Download Builder (.zip)'}</span>
          </button>
        </div>
      </div>

      {exportStatus && (
        <div
          data-testid="tree-export-banner"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 font-mono text-xs text-emerald-300"
        >
          <span>{exportStatus}</span>
          <button
            type="button"
            onClick={() => setExportStatus(null)}
            aria-label="Dismiss export status"
            className="text-emerald-400/70 hover:text-emerald-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Search & Naming Controls Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
        <div className="relative flex-1 min-w-[240px]">
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-coral-400"
            aria-hidden="true"
          >
            EYE-DECIDE&gt;
          </span>
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter folders by name, path, icon, or color..."
            aria-label="Search folders"
            className="w-full rounded-lg border border-zinc-800 bg-black py-2 pl-[104px] pr-8 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-coral-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear folder search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Folder naming style">
          {NAMING_STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onChangeNamingStyle(st.id)}
              className={`rounded-md border px-2.5 py-1.5 font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                namingStyle === st.id
                  ? 'border-coral-500/70 bg-coral-950/60 text-coral-300'
                  : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Pane Command Center */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Pane: Root Groups */}
        <section
          aria-label="Folder branches"
          className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 lg:col-span-3"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              BRANCHES
            </span>
            <button
              type="button"
              onClick={() => {
                setNewFolderMode('root');
                setNewFolderName('');
                setNewFolderNote('');
              }}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-black px-2 py-1 text-[11px] font-medium text-coral-400 hover:border-coral-600/70 cursor-pointer"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Root</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1 max-h-[430px]">
            <div className="px-2 pt-1 pb-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              VIEWS
            </div>
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                groupFilter === 'all'
                  ? 'bg-coral-950/55 text-zinc-100 ring-1 ring-inset ring-coral-500/40'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              <span>All folders</span>
              <span className="font-mono text-[11px] tabular-nums text-coral-400">
                {flatFolders.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setGroupFilter('goat')}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                groupFilter === 'goat'
                  ? 'bg-coral-950/55 text-zinc-100 ring-1 ring-inset ring-coral-500/40'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              <span>Goat Eye icons</span>
              <span className="font-mono text-[11px] tabular-nums text-emerald-400">
                {goatCount}
              </span>
            </button>

            <div className="px-2 pt-3 pb-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              TOP BRANCHES
            </div>
            {rootGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  groupFilter === g.id
                    ? 'bg-coral-950/55 text-zinc-100 ring-1 ring-inset ring-coral-500/40'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                <span className="truncate pr-2">{g.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-500 shrink-0">
                  {g.count}
                </span>
              </button>
            ))}
          </div>

          <div className="border-t border-zinc-800 p-3">
            <label htmlFor="root-path-input" className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1.5">
              WINDOWS TARGET ROOT
            </label>
            <input
              id="root-path-input"
              type="text"
              value={rootPath}
              onChange={(e) => onChangeRootPath(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-black px-2.5 py-1.5 font-mono text-[11px] text-zinc-200 focus:border-coral-500 focus:outline-none"
            />
          </div>
        </section>

        {/* Middle Pane: Interactive Visual Folder Tree */}
        <section
          aria-label="Folder catalog"
          className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              FOLDER TREE
            </span>
            <span className="font-mono text-[11px] tabular-nums text-coral-400">
              {filteredFolders.length} {filteredFolders.length === 1 ? 'MATCH' : 'MATCHES'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-zinc-900 max-h-[485px]">
            {filteredFolders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <Search className="h-6 w-6 text-zinc-600" aria-hidden="true" />
                <p className="mt-2 text-xs text-zinc-400">No folders match that filter.</p>
              </div>
            ) : (
              filteredFolders.map((folder) => {
                const isSelected = selectedFolder?.id === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => onSelectFolder(folder.id)}
                    style={{ paddingLeft: `${14 + folder.depth * 20}px` }}
                    className={`flex w-full items-center gap-3 pr-4 py-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-coral-950/45 ring-1 ring-inset ring-coral-500/35'
                        : 'hover:bg-zinc-900/60'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
                      {folder.code}
                    </span>
                    <FolderIconPreview config={folder.icon} size={32} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium text-zinc-100 truncate">
                          {folder.formattedName}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-zinc-500 truncate">
                        <span className="text-coral-400/90 uppercase">{folder.icon.motif}</span>
                        <span aria-hidden="true">/</span>
                        <span className="truncate">{folder.note || folder.relativePath}</span>
                      </div>
                    </div>
                    {folder.childCount > 0 && (
                      <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0">
                        +{folder.childCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Pane: Selected Folder Inspector & Quick Icon Designer */}
        <section
          aria-label="Folder inspector"
          className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 lg:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              FOLDER INSPECTOR
            </span>
            {selectedFolder && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onMoveFolder(selectedFolder.id, 'up')}
                  disabled={!moveBounds.canMoveUp}
                  aria-label={`Move ${selectedFolder.formattedName} up`}
                  title="Move up among siblings"
                  className="rounded border border-zinc-800 bg-black p-1 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveFolder(selectedFolder.id, 'down')}
                  disabled={!moveBounds.canMoveDown}
                  aria-label={`Move ${selectedFolder.formattedName} down`}
                  title="Move down among siblings"
                  className="rounded border border-zinc-800 bg-black p-1 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                </button>
                <span className="ml-1 font-mono text-[11px] text-emerald-400 tabular-nums">
                  {selectedFolder.code}
                </span>
              </div>
            )}
          </div>

          {newFolderMode ? (
            <form onSubmit={handleCreateFolder} className="flex-1 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="font-mono text-xs font-semibold text-coral-400">
                  {newFolderMode === 'child' && selectedFolder
                    ? `NEW SUBFOLDER IN ${selectedFolder.formattedName}`
                    : 'NEW ROOT BRANCH'}
                </div>
                <button
                  type="button"
                  onClick={() => setNewFolderMode(null)}
                  className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div>
                <label htmlFor="new-folder-name" className="block text-xs text-zinc-400 mb-1">
                  Folder Name
                </label>
                <input
                  id="new-folder-name"
                  type="text"
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. Synthwave Renders"
                  className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-folder-note" className="block text-xs text-zinc-400 mb-1">
                  Short Note (optional)
                </label>
                <input
                  id="new-folder-note"
                  type="text"
                  value={newFolderNote}
                  onChange={(e) => setNewFolderNote(e.target.value)}
                  placeholder="What goes inside this folder?"
                  className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-coral-600 px-3 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
                >
                  Add Folder
                </button>
                <button
                  type="button"
                  onClick={() => setNewFolderMode(null)}
                  className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : selectedFolder ? (
            <div className="flex-1 flex flex-col justify-between p-4 space-y-4">
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-black">
                    <FolderIconPreview config={selectedFolder.icon} size={52} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums leading-none">
                      {selectedFolder.code}
                    </div>
                    <div className="mt-1 font-display text-base font-semibold text-zinc-100 truncate">
                      {selectedFolder.formattedName}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-zinc-500 truncate">
                      {selectedFolder.relativePath}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-folder-name" className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Folder Name
                    </label>
                    <input
                      id="edit-folder-name"
                      type="text"
                      value={selectedFolder.rawName}
                      onChange={(e) => onUpdateFolder(selectedFolder.id, { name: e.target.value })}
                      className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-1.5 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-folder-note" className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Short Note
                    </label>
                    <input
                      id="edit-folder-note"
                      type="text"
                      value={selectedFolder.note}
                      onChange={(e) => onUpdateFolder(selectedFolder.id, { note: e.target.value })}
                      placeholder="What goes inside?"
                      className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-coral-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400 mb-1.5">
                    <span>Icon Shape & Accent</span>
                    <button
                      type="button"
                      onClick={onOpenIconStudio}
                      className="inline-flex items-center gap-1 text-coral-400 hover:text-coral-300 cursor-pointer"
                    >
                      <Palette className="h-3 w-3" aria-hidden="true" />
                      <span>Full Studio</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 mb-2">
                    {QUICK_SHAPES.map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() =>
                          onUpdateFolder(selectedFolder.id, {
                            icon: { ...selectedFolder.icon, shape: sh.id },
                          })
                        }
                        className={`rounded-md border px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                          selectedFolder.icon.shape === sh.id
                            ? 'border-coral-500/70 bg-coral-950/60 text-coral-300'
                            : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        {sh.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_ACCENTS.map((ac) => (
                      <button
                        key={ac.id}
                        type="button"
                        onClick={() =>
                          onUpdateFolder(selectedFolder.id, {
                            icon: { ...selectedFolder.icon, accent: ac.id },
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                          selectedFolder.icon.accent === ac.id
                            ? 'border-coral-500/70 bg-coral-950/60 text-zinc-100'
                            : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${ac.dot}`} aria-hidden="true" />
                        <span>{ac.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-zinc-400 mb-1.5">
                    Center Glyph
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_MOTIFS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onUpdateFolder(selectedFolder.id, {
                            icon: { ...selectedFolder.icon, motif: m.id },
                          })
                        }
                        className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                          selectedFolder.icon.motif === m.id
                            ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                            : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-zinc-800 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setNewFolderMode('child');
                    setNewFolderName('');
                    setNewFolderNote('');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-coral-600 px-3 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
                >
                  <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Subfolder</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFolder(selectedFolder.id)}
                  aria-label={`Delete folder ${selectedFolder.formattedName}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-6 text-xs text-zinc-500">
              Select a folder to customize its name and icon.
            </div>
          )}
        </section>
      </div>

      {/* Bottom Output Dock: ASCII Tree / PowerShell Script / Icon Manifest */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-2.5">
          <div className="flex items-center gap-4">
            {(
              [
                { id: 'tree', label: 'TREE PREVIEW' },
                { id: 'script', label: 'WINDOWS SCRIPT (.PS1)' },
                { id: 'icons', label: `ICON PACK (${uniqueIcons.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBottomTab(tab.id)}
                className={`border-b-2 pb-1 font-mono text-[11px] font-semibold tracking-wider transition-colors cursor-pointer ${
                  bottomTab === tab.id
                    ? 'border-coral-400 text-zinc-100'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {bottomTab !== 'icons' && (
              <button
                type="button"
                onClick={handleCopyPreview}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-black px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 cursor-pointer"
              >
                {copiedTab ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadBuilderZip}
              disabled={isExportingZip}
              className="inline-flex items-center gap-1.5 rounded-md border border-coral-600/60 bg-black px-2.5 py-1 font-mono text-[11px] text-coral-300 hover:border-coral-500 cursor-pointer"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>Export .zip</span>
            </button>
          </div>
        </div>

        <div className="bg-black p-4">
          {bottomTab === 'tree' && (
            <pre className="max-h-52 overflow-auto font-mono text-xs text-zinc-200 leading-relaxed">
              {asciiTree}
            </pre>
          )}
          {bottomTab === 'script' && (
            <pre className="max-h-52 overflow-auto font-mono text-[11px] text-coral-300/90 leading-relaxed">
              {psScript}
            </pre>
          )}
          {bottomTab === 'icons' && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {uniqueIcons.map((item) => (
                <button
                  key={item.filename}
                  type="button"
                  onClick={() => handleDownloadDockIcon(item.icon)}
                  title={`Download ${item.filename}`}
                  className="group flex items-center gap-2.5 rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-left transition-colors hover:border-coral-500/60 cursor-pointer"
                >
                  <FolderIconPreview config={item.icon} size={32} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-medium text-zinc-200 truncate">
                        {item.icon.motif}
                      </span>
                      <Download
                        className="h-3 w-3 shrink-0 text-zinc-600 group-hover:text-emerald-400"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="font-mono text-[10px] text-zinc-500 truncate">
                      {getIconSlug(item.icon)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
