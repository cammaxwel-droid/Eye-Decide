import React from 'react';
import { CheckCircle2, FolderTree, HardDrive, Trash2 } from 'lucide-react';
import type {
  AnalyzedFile,
  DuplicateScanReport,
  FileCategory,
} from '../types/eyedecide';
import { formatBytes } from '../utils/duplicateEngine';

interface StorageOverviewViewProps {
  report: DuplicateScanReport;
  folderCount: number;
  iconCount: number;
  onJumpToDuplicates: () => void;
  onJumpToTree: () => void;
  onRequestSweep: (files: AnalyzedFile[]) => void;
}

const CAT_BAR_COLOR: Record<FileCategory, string> = {
  images: 'bg-coral-500',
  videos: 'bg-emerald-500',
  apps: 'bg-zinc-200',
  archives: 'bg-red-500',
  audio: 'bg-zinc-400',
  other: 'bg-zinc-600',
};

const CAT_TEXT_COLOR: Record<FileCategory, string> = {
  images: 'text-coral-400',
  videos: 'text-emerald-400',
  apps: 'text-zinc-200',
  archives: 'text-red-400',
  audio: 'text-zinc-400',
  other: 'text-zinc-500',
};

export const StorageOverviewView: React.FC<StorageOverviewViewProps> = ({
  report,
  folderCount,
  iconCount,
  onJumpToDuplicates,
  onJumpToTree,
  onRequestSweep,
}) => {
  const afterSweepBytes = Math.max(0, report.totalBytes - report.reclaimableBytes);
  const reductionPct =
    report.totalBytes > 0
      ? Number(((report.reclaimableBytes / report.totalBytes) * 100).toFixed(1))
      : 0;

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
      <section
        aria-label="Storage and organization metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-xs font-medium text-zinc-400">Files Scanned</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-zinc-100 tabular-nums">
            {report.totalFiles}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400 tabular-nums">
            {formatBytes(report.totalBytes)} total footprint
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-xs font-medium text-zinc-400">Duplicate Copies</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              report.duplicateFileCount > 0 ? 'text-red-400' : 'text-coral-400'
            }`}
          >
            {report.duplicateFileCount}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400 tabular-nums">
            across {report.duplicateGroupCount} duplicate clusters
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-xs font-medium text-zinc-400">Reclaimable Space</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {formatBytes(report.reclaimableBytes)}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400 tabular-nums">
            -{reductionPct}% after safe sweep
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="text-xs font-medium text-zinc-400">Folder Tree Ready</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-coral-400 tabular-nums">
            {folderCount}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400 tabular-nums">
            {iconCount} custom .ico icons wired
          </div>
        </div>
      </section>

      {/* Breakdown Bars */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-4 w-4 text-coral-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-zinc-100">
                Storage Breakdown by Type
              </h2>
              <p className="text-xs text-zinc-400">
                {report.sourceLabel} · {report.isRealScan ? 'Live local folder scan' : 'Sample dataset'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onJumpToTree}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-black px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-coral-600/70 hover:text-coral-300 cursor-pointer"
          >
            <FolderTree className="h-3.5 w-3.5 text-coral-400" aria-hidden="true" />
            <span>Open Folder Tree</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-lg border border-zinc-800 bg-black p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-300">File Category Mix</span>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {formatBytes(report.totalBytes)}
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-sm bg-zinc-900">
                {report.categories
                  .filter((c) => c.percent > 0)
                  .map((c) => (
                    <div
                      key={c.category}
                      className={`h-full transition-all duration-300 ${CAT_BAR_COLOR[c.category]}`}
                      style={{ width: `${c.percent}%` }}
                      title={`${c.label}: ${formatBytes(c.bytes)} (${c.percent}%)`}
                    />
                  ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
                {report.categories
                  .filter((c) => c.count > 0)
                  .map((c) => (
                    <div
                      key={c.category}
                      className="rounded-md border border-zinc-900 bg-zinc-950 p-2.5"
                    >
                      <div className={`text-xs font-medium ${CAT_TEXT_COLOR[c.category]}`}>
                        {c.label}
                      </div>
                      <div className="mt-1 font-mono text-xs text-zinc-200 tabular-nums">
                        {formatBytes(c.bytes)}{' '}
                        <span className="text-zinc-500">({c.count})</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-lg border border-zinc-800 bg-black p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>After Duplicate Sweep</span>
                <span className="font-mono text-emerald-400 tabular-nums">-{reductionPct}%</span>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-300">Current</span>
                    <span className="font-mono text-zinc-200 tabular-nums">
                      {formatBytes(report.totalBytes)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm bg-zinc-900">
                    <div className="h-full w-full bg-zinc-500" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-coral-300">After Cleanup</span>
                    <span className="font-mono text-coral-300 tabular-nums">
                      {formatBytes(afterSweepBytes)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm bg-zinc-900">
                    <div
                      className="h-full bg-coral-500 transition-all duration-300"
                      style={{ width: `${Math.max(4, 100 - reductionPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onJumpToDuplicates}
              className="w-full rounded-lg bg-coral-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
            >
              Inspect All Files ({report.totalFiles})
            </button>
          </div>
        </div>
      </section>

      {/* Top Duplicate Clusters */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              Largest Duplicate Clusters
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Exact hash matches sorted by reclaimable space.
            </p>
          </div>
        </div>

        {report.groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-400" aria-hidden="true" />
            <h3 className="mt-3 font-display text-base font-semibold text-zinc-100">
              Zero duplicate clusters remaining
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Scan another local folder on your ThinkPad to keep hunting clutter.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-zinc-800/80">
            {report.groups.map((grp) => {
              const dupesOnly = grp.files.filter((f) => f.status === 'duplicate');
              return (
                <div
                  key={grp.groupId}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-emerald-400">
                        {grp.groupId}
                      </span>
                      <span className="font-mono text-sm font-semibold text-zinc-100 truncate">
                        {grp.fileName}
                      </span>
                      <span className="font-mono text-xs text-zinc-500">
                        {grp.files.length} copies
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-zinc-400 truncate">
                      Keep: {grp.files[0]?.relativePath}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right font-mono text-xs tabular-nums">
                      <div className="text-coral-400">
                        {formatBytes(grp.reclaimableBytes)} reclaimable
                      </div>
                      <div className="text-zinc-500">
                        {formatBytes(grp.fileSizeBytes)} each
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRequestSweep(dupesOnly)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sweep {dupesOnly.length}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
