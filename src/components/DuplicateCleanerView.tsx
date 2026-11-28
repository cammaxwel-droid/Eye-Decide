import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  FolderOpen,
  HardDrive,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AnalyzedFile, DuplicateScanReport, DuplicateStatus } from '../types/eyedecide';
import { formatBytes } from '../utils/duplicateEngine';

interface DuplicateCleanerViewProps {
  report: DuplicateScanReport;
  isScanningLocal: boolean;
  scanProgress: { current: number; total: number; stage?: string } | null;
  onScanLocalFiles: (files: FileList) => void;
  onRequestSweep: (files: AnalyzedFile[]) => void;
  onPromoteKeeper: (file: AnalyzedFile) => void;
}

type StatusFilter = 'all' | 'duplicate' | 'large' | 'keeper';
type SortKey = 'status' | 'size' | 'name' | 'folder' | 'type';

const STATUS_WEIGHT: Record<DuplicateStatus, number> = {
  duplicate: 0,
  large: 1,
  keeper: 2,
  unique: 3,
};

export const DuplicateCleanerView: React.FC<DuplicateCleanerViewProps> = ({
  report,
  isScanningLocal,
  scanProgress,
  onScanLocalFiles,
  onRequestSweep,
  onPromoteKeeper,
}) => {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('status');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDragging, setIsDragging] = useState(false);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    const c = { all: report.files.length, duplicate: 0, large: 0, keeper: 0 };
    for (const f of report.files) {
      if (f.status === 'duplicate') c.duplicate += 1;
      if (f.status === 'keeper') c.keeper += 1;
      if (f.sizeBytes >= 50 * 1024 * 1024) c.large += 1;
    }
    return c;
  }, [report.files]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = report.files.filter((f) => {
      if (filter === 'duplicate' && f.status !== 'duplicate') return false;
      if (filter === 'keeper' && f.status !== 'keeper') return false;
      if (filter === 'large' && f.sizeBytes < 50 * 1024 * 1024) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.folder.toLowerCase().includes(q) ||
        f.extension.toLowerCase().includes(q) ||
        f.status.toLowerCase().includes(q) ||
        f.hash.toLowerCase().includes(q) ||
        (f.groupId?.toLowerCase().includes(q) ?? false)
      );
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'size':
          return (b.sizeBytes - a.sizeBytes) * dir;
        case 'name':
          return a.name.localeCompare(b.name) * dir;
        case 'folder':
          return a.folder.localeCompare(b.folder) * dir;
        case 'type':
          return a.extension.localeCompare(b.extension) * dir;
        case 'status':
        default: {
          const wDiff = STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status];
          if (wDiff !== 0) return wDiff * dir;
          return b.sizeBytes - a.sizeBytes;
        }
      }
    });
  }, [report.files, filter, search, sortBy, sortDir]);

  const handleSortHeader = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  const duplicateFiles = useMemo(
    () => report.files.filter((f) => f.status === 'duplicate'),
    [report.files]
  );

  const selectedFiles = useMemo(
    () => report.files.filter((f) => selectedIds.has(f.id)),
    [report.files, selectedIds]
  );

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const autoSelectDuplicates = () => {
    setSelectedIds(new Set(duplicateFiles.map((f) => f.id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleFolderPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      setSelectedIds(new Set());
      onScanLocalFiles(files);
    }
    e.target.value = '';
  };

  const renderStatus = (f: AnalyzedFile) => {
    if (f.status === 'duplicate') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Duplicate</span>
        </span>
      );
    }
    if (f.status === 'keeper') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Keeper</span>
        </span>
      );
    }
    if (f.status === 'large') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-coral-400">
          <HardDrive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Large</span>
        </span>
      );
    }
    return <span className="text-xs text-zinc-500">Unique</span>;
  };

  const isFiltered = Boolean(search.trim()) || filter !== 'all';

  const handleDropFiles = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setSelectedIds(new Set());
      onScanLocalFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-4">
      {/* Local Folder Scanner Banner (click or drop files) */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDropFiles}
        className={`rounded-xl border p-4 space-y-3.5 transition-colors ${
          isDragging
            ? 'border-coral-500 bg-coral-950/30'
            : 'border-zinc-800 bg-zinc-950'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-black p-1 border border-zinc-800">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'duplicate', label: `Duplicates (${counts.duplicate})` },
                { id: 'large', label: `Large 50MB+ (${counts.large})` },
                { id: 'keeper', label: `Keepers (${counts.keeper})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-coral-950/90 text-coral-300 ring-1 ring-inset ring-coral-500/40'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="hidden xl:flex items-center gap-2 font-mono text-xs text-zinc-400 tabular-nums">
              <span className="text-emerald-400">{formatBytes(report.reclaimableBytes)}</span>
              <span>reclaimable</span>
              <span aria-hidden="true">·</span>
              <span className="text-coral-400">{report.duplicateGroupCount} groups</span>
            </div>

            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              onChange={handleFolderPick}
              className="sr-only"
              aria-label="Scan local laptop folder"
            />
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              disabled={isScanningLocal}
              className="inline-flex items-center gap-2 rounded-lg bg-coral-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-coral-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isScanningLocal && scanProgress
                  ? `${scanProgress.stage ?? 'Hashing'} ${scanProgress.current}/${scanProgress.total}...`
                  : 'Scan Local Folder'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3 min-w-[240px]">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by filename, folder, status, or hash..."
                aria-label="Filter files by filename, folder, status, or hash"
                className="w-full rounded-lg border border-zinc-800 bg-black py-2 pl-9 pr-8 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-coral-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear file search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {isFiltered && (
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                Showing <span className="text-emerald-400">{filtered.length}</span> of{' '}
                {report.files.length}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {duplicateFiles.length > 0 && (
              <button
                type="button"
                onClick={selectedIds.size > 0 ? clearSelection : autoSelectDuplicates}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs font-medium text-zinc-200 hover:border-coral-600/70 hover:text-coral-300 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>
                  {selectedIds.size > 0
                    ? `Clear Selected (${selectedIds.size})`
                    : `Auto-Select Duplicates (${duplicateFiles.length})`}
                </span>
              </button>
            )}

            {selectedFiles.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onRequestSweep(selectedFiles);
                  setSelectedIds(new Set());
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sweep Selected ({selectedFiles.length})</span>
              </button>
            ) : duplicateFiles.length > 0 ? (
              <button
                type="button"
                onClick={() => onRequestSweep(duplicateFiles)}
                aria-label={`Sweep All Duplicates (${duplicateFiles.length})`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sweep All Duplicates ({duplicateFiles.length})</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* File Table */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 bg-black/70 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <th className="w-10 px-4 py-3">
                  <span className="sr-only">Select</span>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSortHeader('name')}
                    className="inline-flex items-center gap-1 hover:text-zinc-100 cursor-pointer"
                  >
                    <span>File</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSortHeader('folder')}
                    className="inline-flex items-center gap-1 hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Folder</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSortHeader('status')}
                    className="inline-flex items-center gap-1 hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Status</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSortHeader('type')}
                    className="inline-flex items-center gap-1 hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Type</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSortHeader('size')}
                    className="inline-flex items-center justify-end gap-1 hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Size</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-zinc-500">
                    {report.files.length === 0
                      ? 'No files loaded. Click Scan Local Folder to inspect a folder on your ThinkPad.'
                      : 'No files match the active search or filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((file) => {
                  const checked = selectedIds.has(file.id);
                  return (
                    <tr
                      key={file.id}
                      className={`transition-colors ${
                        checked ? 'bg-coral-950/30' : 'hover:bg-zinc-900/50'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(file.id)}
                          aria-label={`Select ${file.name}`}
                          className="h-4 w-4 rounded border-zinc-700 bg-black accent-coral-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-3 max-w-[290px]">
                        <div className="font-mono font-medium text-zinc-100 truncate">
                          {file.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-zinc-500">
                          <span>#{file.hash.slice(0, 8)}</span>
                          {file.groupId && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400">
                                {file.groupId} ({file.groupCount} copies)
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 max-w-[220px] font-mono text-[11px] text-zinc-400 truncate">
                        {file.folder}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">{renderStatus(file)}</td>
                      <td className="px-3 py-3 font-mono text-[11px] uppercase text-zinc-500">
                        {file.extension}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-zinc-200 tabular-nums whitespace-nowrap">
                        {formatBytes(file.sizeBytes)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {file.status === 'duplicate' ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onPromoteKeeper(file)}
                              aria-label={`Set ${file.name} as keeper`}
                              className="rounded-md border border-zinc-700 bg-black px-2 py-1 text-[11px] font-medium text-emerald-400 transition-colors hover:border-emerald-500/60 cursor-pointer"
                            >
                              Set Keeper
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestSweep([file])}
                              aria-label={`Sweep ${file.name}`}
                              className="rounded-md border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 transition-colors hover:bg-red-500/20 cursor-pointer"
                            >
                              Sweep
                            </button>
                          </div>
                        ) : file.status === 'large' ? (
                          <button
                            type="button"
                            onClick={() => onRequestSweep([file])}
                            aria-label={`Sweep ${file.name}`}
                            className="rounded-md border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 transition-colors hover:bg-red-500/20 cursor-pointer"
                          >
                            Sweep
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-zinc-600">Keep</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
