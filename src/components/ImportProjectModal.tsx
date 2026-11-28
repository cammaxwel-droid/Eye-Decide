import React, { useEffect, useState } from 'react';
import { FileJson, FolderSearch, Upload, X } from 'lucide-react';
import { PROJECT_PRESETS, type ProjectPreset } from '../data/presets';

interface ImportProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectWorkspace: () => Promise<void>;
  onSelectPreset: (preset: ProjectPreset) => void;
  onAnalyzeCustomJson: (rawJson: string, label: string) => Promise<void>;
}

export const ImportProjectModal: React.FC<ImportProjectModalProps> = ({
  isOpen,
  onClose,
  onSelectWorkspace,
  onSelectPreset,
  onAnalyzeCustomJson,
}) => {
  const [customJson, setCustomJson] = useState('');
  const [projectLabel, setProjectLabel] = useState('Custom Local Project');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCustomJson(text);
    setProjectLabel(file.name.replace(/\.json$/i, '') || 'Uploaded Manifest');
    setErrorMsg(null);
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customJson.trim()) {
      setErrorMsg('Paste a valid package.json payload or upload a file first.');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onAnalyzeCustomJson(customJson, projectLabel.trim() || 'Custom Manifest');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse package.json.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWorkspaceClick = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onSelectWorkspace();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Workspace scan failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-project-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FolderSearch className="h-5 w-5 text-coral-400" aria-hidden="true" />
            <h2 id="import-project-title" className="font-display text-lg font-semibold text-zinc-100">
              Select or Import Project
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project importer"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div>
            <h3 className="text-xs font-medium text-zinc-300 mb-3">
              Workspaces & Presets
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleWorkspaceClick}
                className="flex flex-col items-start rounded-lg border border-zinc-800 bg-black p-3.5 text-left transition-colors hover:border-coral-500/70 hover:bg-zinc-900/50 cursor-pointer"
              >
                <span className="text-sm font-semibold text-zinc-100">Live Workspace</span>
                <span className="mt-1 text-xs text-zinc-400">
                  Local package.json & src/
                </span>
              </button>

              {PROJECT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    onSelectPreset(preset);
                    onClose();
                  }}
                  className="flex flex-col items-start rounded-lg border border-zinc-800 bg-black p-3.5 text-left transition-colors hover:border-coral-500/70 hover:bg-zinc-900/50 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-zinc-100">{preset.name}</span>
                  <span className="mt-1 text-xs text-zinc-400">{preset.subtitle}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleCustomSubmit} className="space-y-3 border-t border-zinc-800 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="custom-pkg-json" className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                <FileJson className="h-4 w-4 text-coral-400" aria-hidden="true" />
                <span>Paste or Upload package.json</span>
              </label>

              <label className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-black px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-900 cursor-pointer">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload .json</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div>
              <label htmlFor="project-label-input" className="block text-xs text-zinc-400 mb-1">
                Project Label
              </label>
              <input
                id="project-label-input"
                type="text"
                value={projectLabel}
                onChange={(e) => setProjectLabel(e.target.value)}
                placeholder="e.g. customer-portal"
                className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-sm text-zinc-100 focus:border-coral-500 focus:outline-none"
              />
            </div>

            <textarea
              id="custom-pkg-json"
              rows={7}
              value={customJson}
              onChange={(e) => {
                setCustomJson(e.target.value);
                setErrorMsg(null);
              }}
              placeholder={'{\n  "name": "my-app",\n  "dependencies": {\n    "react": "^19.0.0",\n    "moment": "^2.30.1"\n  }\n}'}
              className="w-full rounded-lg border border-zinc-800 bg-black p-3 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-coral-500 focus:outline-none"
            />

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-red-400">
                {errorMsg}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-coral-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-coral-500 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'Analyzing...' : 'Analyze Manifest'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
