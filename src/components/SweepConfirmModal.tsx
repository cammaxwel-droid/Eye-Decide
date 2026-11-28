import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Package, ShieldCheck, Trash2, X } from 'lucide-react';
import type { AnalyzedFile, SweepMode } from '../types/eyedecide';
import { formatBytes, generateSafeCleanupScript } from '../utils/duplicateEngine';
import { exportDuplicateSweepZip, triggerBlobDownload } from '../utils/treeExport';

interface SweepConfirmModalProps {
  isOpen: boolean;
  filesToSweep: AnalyzedFile[];
  basePathHint: string;
  onClose: () => void;
  onConfirmSweep: (files: AnalyzedFile[], mode: SweepMode, scriptContent: string) => void;
}

export const SweepConfirmModal: React.FC<SweepConfirmModalProps> = ({
  isOpen,
  filesToSweep,
  basePathHint,
  onClose,
  onConfirmSweep,
}) => {
  const [mode, setMode] = useState<SweepMode>('recycle');
  const [targetRoot, setTargetRoot] = useState(basePathHint);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTargetRoot(basePathHint);
  }, [basePathHint]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const totalBytes = useMemo(
    () => filesToSweep.reduce((s, f) => s + f.sizeBytes, 0),
    [filesToSweep]
  );

  const script = useMemo(
    () => generateSafeCleanupScript(filesToSweep, targetRoot, mode),
    [filesToSweep, targetRoot, mode]
  );

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadScript = () => {
    triggerBlobDownload(script, 'text/plain;charset=utf-8', 'Sweep-Duplicates.ps1');
  };

  const handleDownloadSweepPack = () => {
    exportDuplicateSweepZip(filesToSweep, targetRoot, mode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sweep-modal-title"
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
              <h2 id="sweep-modal-title" className="font-display text-lg font-semibold text-zinc-100">
                Confirm Safe Duplicate Sweep ({filesToSweep.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Non-destructive: moves files to Recycle Bin or Quarantine folder, never permanent delete.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close duplicate sweep modal"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-zinc-800 bg-black p-4">
            <div>
              <div className="text-xs text-zinc-400">Files Queued</div>
              <div className="mt-1 font-mono text-lg font-semibold text-coral-400 tabular-nums">
                {filesToSweep.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Space Reclaimed</div>
              <div className="mt-1 font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                {formatBytes(totalBytes)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('recycle')}
              className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                mode === 'recycle'
                  ? 'border-coral-500/70 bg-coral-950/40'
                  : 'border-zinc-800 bg-black hover:border-zinc-700'
              }`}
            >
              <span className="text-xs font-semibold text-zinc-100">Send to Recycle Bin</span>
              <span className="mt-1 text-[11px] text-zinc-400">
                Uses Windows Recycle Bin so any file can be restored.
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMode('quarantine')}
              className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                mode === 'quarantine'
                  ? 'border-coral-500/70 bg-coral-950/40'
                  : 'border-zinc-800 bg-black hover:border-zinc-700'
              }`}
            >
              <span className="text-xs font-semibold text-zinc-100">
                Move to _EYE_DECIDE_QUARANTINE
              </span>
              <span className="mt-1 text-[11px] text-zinc-400">
                Collects duplicates in one review folder first.
              </span>
            </button>
          </div>

          <div>
            <label htmlFor="sweep-root-input" className="block text-xs text-zinc-400 mb-1">
              Scanned Parent Folder on ThinkPad
            </label>
            <input
              id="sweep-root-input"
              type="text"
              value={targetRoot}
              onChange={(e) => setTargetRoot(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-zinc-300 mb-1.5">Queued Files</div>
            <div className="max-h-36 overflow-y-auto rounded-lg border border-zinc-800 bg-black divide-y divide-zinc-900">
              {filesToSweep.map((f) => (
                <div key={f.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="font-mono text-zinc-200 truncate">{f.relativePath}</span>
                  <span className="font-mono text-zinc-500 tabular-nums shrink-0">
                    {formatBytes(f.sizeBytes)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Windows Cleanup Script (Sweep-Duplicates.ps1)</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 text-xs text-coral-400 hover:text-coral-300 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadScript}
                  className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-zinc-100 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>.ps1 Only</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSweepPack}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                >
                  <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download Sweep Pack (.zip)</span>
                </button>
              </div>
            </div>
            <pre className="max-h-36 overflow-auto rounded-lg border border-zinc-800 bg-black p-3 font-mono text-[11px] text-coral-300/90">
              {script}
            </pre>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-zinc-800 bg-black px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-900 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirmSweep(filesToSweep, mode, script)}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Sweep {filesToSweep.length} {filesToSweep.length === 1 ? 'File' : 'Files'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
