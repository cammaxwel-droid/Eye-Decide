import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Terminal, Trash2, X } from 'lucide-react';
import type { AnalyzedPackage, PackageManager } from '../types/optimizer';
import { buildCleanPackageJson, generateTerminalCommand } from '../utils/analyzer';

interface BulkRemovalModalProps {
  isOpen: boolean;
  packagesToRemove: AnalyzedPackage[];
  rawPackageJson: string;
  packageManager: PackageManager;
  onClose: () => void;
  onConfirmRemove: (names: string[]) => void;
}

export const BulkRemovalModal: React.FC<BulkRemovalModalProps> = ({
  isOpen,
  packagesToRemove,
  rawPackageJson,
  packageManager,
  onClose,
  onConfirmRemove,
}) => {
  const [copiedCmd, setCopiedCmd] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const names = packagesToRemove.map((p) => p.name);
  const totalDisk = packagesToRemove.reduce((acc, p) => acc + p.diskMb, 0);
  const totalGzip = packagesToRemove.reduce((acc, p) => acc + p.gzipKb, 0);
  const totalInstallSec = packagesToRemove.reduce((acc, p) => acc + p.installTimeMs, 0) / 1000;
  const cliCommand = generateTerminalCommand(names, packageManager, { pruneCache: true });

  let previewJson = rawPackageJson;
  try {
    previewJson = buildCleanPackageJson(rawPackageJson, names).cleanedJson;
  } catch {
    // Keep raw fallback if JSON invalid
  }

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-removal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <Trash2 className="h-5 w-5 text-red-400" aria-hidden="true" />
            <div>
              <h2 id="bulk-removal-title" className="font-display text-lg font-semibold text-zinc-100">
                Confirm Dependency Removal ({packagesToRemove.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Removes packages from active manifest and saves snapshot.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk removal confirmation"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid grid-cols-3 gap-3 rounded-lg border border-zinc-800 bg-black p-4">
            <div>
              <div className="text-xs text-zinc-400">Disk Reclaimed</div>
              <div className="mt-1 font-mono text-lg font-semibold text-coral-400 tabular-nums">
                {totalDisk.toFixed(1)} MB
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Gzip Saved</div>
              <div className="mt-1 font-mono text-lg font-semibold text-coral-400 tabular-nums">
                {totalGzip.toFixed(1)} kB
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Install Saved</div>
              <div className="mt-1 font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                {totalInstallSec.toFixed(1)} s
              </div>
            </div>
          </div>

          {packagesToRemove.some((p) => p.risk === 'caution') && (
            <div className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                Includes Caution build/type packages. Verify scripts before running uninstall.
              </span>
            </div>
          )}

          <div>
            <h3 className="text-xs font-medium text-zinc-300 mb-2">
              Packages Queued
            </h3>
            <div className="max-h-44 overflow-y-auto rounded-lg border border-zinc-800 bg-black divide-y divide-zinc-900">
              {packagesToRemove.map((pkg) => (
                <div key={pkg.name} className="flex items-center justify-between px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-medium text-zinc-100 truncate">{pkg.name}</span>
                    <span className="text-zinc-500">{pkg.version}</span>
                    <span className="text-zinc-600">·</span>
                    <span className="text-zinc-400">{pkg.status}</span>
                  </div>
                  <div className="font-mono text-zinc-400 tabular-nums shrink-0">
                    {pkg.diskMb.toFixed(1)} MB
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                <Terminal className="h-3.5 w-3.5 text-coral-400" aria-hidden="true" />
                <span>Terminal Command ({packageManager})</span>
              </div>
              <button
                type="button"
                onClick={handleCopyCommand}
                className="inline-flex items-center gap-1.5 text-xs text-coral-400 hover:text-coral-300 cursor-pointer"
              >
                {copiedCmd ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Command</span>
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-zinc-800 bg-black p-3 font-mono text-xs text-coral-300 leading-relaxed">
              {cliCommand}
            </pre>
          </div>

          <div>
            <h3 className="text-xs font-medium text-zinc-300 mb-2">
              Resulting package.json
            </h3>
            <pre className="max-h-36 overflow-y-auto rounded-lg border border-zinc-800 bg-black p-3 font-mono text-[11px] text-zinc-300">
              {previewJson}
            </pre>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-zinc-800 bg-black px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-900 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirmRemove(names)}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-500 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Remove {packagesToRemove.length} Packages</span>
          </button>
        </div>
      </div>
    </div>
  );
};
