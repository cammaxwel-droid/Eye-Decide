import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Eye, EyeOff, RotateCcw, Shield, Trash2, Wrench } from 'lucide-react';
import type { ConfigBackupEntry } from '../types/optimizer';
import {
  computeSimpleHash,
  createConfigBackup,
  updateNpmrcContent,
} from '../utils/surekitEngine';

interface ConfigBackupsViewProps {
  rawPackageJson: string;
  onUpdatePackageJson: (nextJson: string, summary: string) => void;
}

type ProjectField = 'description' | 'private' | 'engines.node' | 'scripts.add';
type NpmrcKey = 'save-exact' | 'fund' | 'audit' | 'ignore-scripts' | 'loglevel' | 'registry' | 'cache';

export const ConfigBackupsView: React.FC<ConfigBackupsViewProps> = ({
  rawPackageJson,
  onUpdatePackageJson,
}) => {
  const [projectField, setProjectField] = useState<ProjectField>('description');
  const [projectValue, setProjectValue] = useState('');
  const [scriptName, setScriptName] = useState('');
  const [projectError, setProjectError] = useState<string | null>(null);
  const [showManifestPreview, setShowManifestPreview] = useState(true);
  const [copiedManifest, setCopiedManifest] = useState(false);

  const [npmrcText, setNpmrcText] = useState<string>(() => {
    try {
      return localStorage.getItem('npm-optimizer.npmrc') ?? '# Project .npmrc\nsave-exact=false\nfund=false\n';
    } catch {
      return '# Project .npmrc\nsave-exact=false\nfund=false\n';
    }
  });
  const [npmrcKey, setNpmrcKey] = useState<NpmrcKey>('save-exact');
  const [npmrcValue, setNpmrcValue] = useState('true');
  const [npmrcError, setNpmrcError] = useState<string | null>(null);

  const [backups, setBackups] = useState<ConfigBackupEntry[]>(() => {
    try {
      const saved = localStorage.getItem('npm-optimizer.backups');
      return saved ? (JSON.parse(saved) as ConfigBackupEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('npm-optimizer.npmrc', npmrcText);
      localStorage.setItem('npm-optimizer.backups', JSON.stringify(backups.slice(0, 25)));
    } catch {
      // ignore storage quota errors
    }
  }, [npmrcText, backups]);

  const handleApplyProjectEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setProjectError(null);
    setStatusMessage(null);

    try {
      const parsed = JSON.parse(rawPackageJson) as Record<string, unknown>;
      if (projectField === 'description') {
        if (!projectValue.trim()) throw new Error('Enter a project description.');
        parsed.description = projectValue.trim();
      } else if (projectField === 'private') {
        if (projectValue.trim() !== 'true' && projectValue.trim() !== 'false') {
          throw new Error('Private flag must be true or false.');
        }
        parsed.private = projectValue.trim() === 'true';
      } else if (projectField === 'engines.node') {
        if (!/^(>=|\^|~)?\d+\.\d+\.\d+$/.test(projectValue.trim())) {
          throw new Error('Use exact or range semver format like >=22.0.0 or 22.14.0.');
        }
        const engines = (parsed.engines as Record<string, string>) ?? {};
        engines.node = projectValue.trim();
        parsed.engines = engines;
      } else if (projectField === 'scripts.add') {
        const key = scriptName.trim();
        if (!key || !/^[a-zA-Z0-9_][a-zA-Z0-9_:@./-]*$/.test(key)) {
          throw new Error('Enter a valid npm script name (e.g. audit:deps).');
        }
        if (!projectValue.trim()) throw new Error('Enter a script command body.');
        const scripts = (parsed.scripts as Record<string, string>) ?? {};
        scripts[key] = projectValue.trim();
        parsed.scripts = scripts;
      }

      const nextJson = JSON.stringify(parsed, null, 2) + '\n';
      const summary = `Edit package.json (${projectField})`;
      const backup = createConfigBackup('package.json', summary, rawPackageJson, nextJson);
      setBackups((prev) => [backup, ...prev]);
      onUpdatePackageJson(nextJson, summary);
      setStatusMessage(`Verified & saved ${summary} (SHA-256: ${backup.afterHash})`);
      setProjectValue('');
      setScriptName('');
    } catch (err) {
      setProjectError(err instanceof Error ? err.message : 'Unable to update package.json');
    }
  };

  const handleApplyNpmrcEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setNpmrcError(null);
    setStatusMessage(null);

    try {
      const { nextContent, summary } = updateNpmrcContent(npmrcText, npmrcKey, npmrcValue);
      const backup = createConfigBackup('.npmrc', summary, npmrcText, nextContent);
      setBackups((prev) => [backup, ...prev]);
      setNpmrcText(nextContent);
      setStatusMessage(`Verified & saved ${summary} (SHA-256: ${backup.afterHash})`);
    } catch (err) {
      setNpmrcError(err instanceof Error ? err.message : 'Invalid .npmrc value');
    }
  };

  const handleRestoreBackup = (entry: ConfigBackupEntry) => {
    if (entry.target === 'package.json') {
      if (computeSimpleHash(rawPackageJson) !== entry.afterHash) {
        setStatusMessage('Restore blocked: package.json changed since this backup was recorded.');
        return;
      }
      onUpdatePackageJson(entry.beforeContent, `Restored ${entry.summary}`);
    } else {
      if (computeSimpleHash(npmrcText) !== entry.afterHash) {
        setStatusMessage('Restore blocked: .npmrc changed since this backup was recorded.');
        return;
      }
      setNpmrcText(entry.beforeContent);
    }
    setStatusMessage(`Restored exact original bytes for ${entry.target} (${entry.beforeHash}).`);
  };

  const handleCopyManifest = async () => {
    try {
      await navigator.clipboard.writeText(rawPackageJson);
      setCopiedManifest(true);
      setTimeout(() => setCopiedManifest(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-coral-500/40 bg-coral-950/40 px-4 py-3 text-xs text-coral-200">
          <CheckCircle2 className="h-4 w-4 text-coral-400 shrink-0" aria-hidden="true" />
          <span className="font-mono">{statusMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Menu 9.1: Project Manifest Editor */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2.5 border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-2.5">
              <Wrench className="h-4 w-4 text-coral-400" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-semibold text-zinc-100">
                  Project Manifest (package.json)
                </h2>
                <p className="text-xs text-zinc-400">
                  Atomic edits with byte backup.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowManifestPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-black px-2.5 py-1 text-xs text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 cursor-pointer"
            >
              {showManifestPreview ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hide JSON</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View JSON</span>
                </>
              )}
            </button>
          </div>

          <form onSubmit={handleApplyProjectEdit} className="space-y-3">
            <div>
              <label htmlFor="cfg-pkg-field" className="block text-xs text-zinc-400 mb-1">
                Target Field
              </label>
              <select
                id="cfg-pkg-field"
                value={projectField}
                onChange={(e) => {
                  setProjectField(e.target.value as ProjectField);
                  setProjectError(null);
                }}
                className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
              >
                <option value="description">description</option>
                <option value="private">private (true / false)</option>
                <option value="engines.node">engines.node (e.g. &gt;=22.0.0)</option>
                <option value="scripts.add">scripts (add or update)</option>
              </select>
            </div>

            {projectField === 'scripts.add' && (
              <div>
                <label htmlFor="cfg-script-name" className="block text-xs text-zinc-400 mb-1">
                  Script Name
                </label>
                <input
                  id="cfg-script-name"
                  type="text"
                  value={scriptName}
                  onChange={(e) => setScriptName(e.target.value)}
                  placeholder="e.g. check:deps"
                  className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="cfg-pkg-val" className="block text-xs text-zinc-400 mb-1">
                New Value
              </label>
              <input
                id="cfg-pkg-val"
                type="text"
                value={projectValue}
                onChange={(e) => setProjectValue(e.target.value)}
                placeholder={
                  projectField === 'private'
                    ? 'true'
                    : projectField === 'engines.node'
                    ? '>=22.0.0'
                    : 'Value...'
                }
                className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
              />
            </div>

            {projectError && (
              <p role="alert" className="text-xs text-red-400">
                {projectError}
              </p>
            )}

            <button
              type="submit"
              className="rounded-lg bg-coral-600 px-4 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
            >
              Preview & Save with Backup
            </button>
          </form>

          {showManifestPreview && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                <span>Current package.json</span>
                <button
                  type="button"
                  onClick={handleCopyManifest}
                  className="inline-flex items-center gap-1 text-coral-400 hover:text-coral-300 cursor-pointer"
                >
                  {copiedManifest ? (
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
              </div>
              <pre className="max-h-48 overflow-auto rounded-lg border border-zinc-800 bg-black p-3 font-mono text-[11px] text-zinc-300">
                {rawPackageJson}
              </pre>
            </div>
          )}
        </section>

        {/* Menu 9.2: .npmrc Editor */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-zinc-800 pb-3">
            <Shield className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-100">
                npm Config (.npmrc)
              </h2>
              <p className="text-xs text-zinc-400">
                Use RESET to clear an override.
              </p>
            </div>
          </div>

          <form onSubmit={handleApplyNpmrcEdit} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cfg-npmrc-key" className="block text-xs text-zinc-400 mb-1">
                  Setting Key
                </label>
                <select
                  id="cfg-npmrc-key"
                  value={npmrcKey}
                  onChange={(e) => {
                    setNpmrcKey(e.target.value as NpmrcKey);
                    setNpmrcError(null);
                  }}
                  className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                >
                  <option value="save-exact">save-exact</option>
                  <option value="fund">fund</option>
                  <option value="audit">audit</option>
                  <option value="ignore-scripts">ignore-scripts</option>
                  <option value="loglevel">loglevel</option>
                  <option value="registry">registry (https)</option>
                  <option value="cache">cache (path)</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfg-npmrc-val" className="block text-xs text-zinc-400 mb-1">
                  Value (or RESET)
                </label>
                <input
                  id="cfg-npmrc-val"
                  type="text"
                  value={npmrcValue}
                  onChange={(e) => setNpmrcValue(e.target.value)}
                  placeholder="true / false / RESET"
                  className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                />
              </div>
            </div>

            {npmrcError && (
              <p role="alert" className="text-xs text-red-400">
                {npmrcError}
              </p>
            )}

            <button
              type="submit"
              className="rounded-lg bg-coral-600 px-4 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
            >
              Apply .npmrc Override
            </button>
          </form>

          <pre className="rounded-lg border border-zinc-800 bg-black p-3 font-mono text-xs text-coral-300">
            {npmrcText || '(empty .npmrc)'}
          </pre>
        </section>
      </div>

      {/* Menu 9.3: Configuration Backups */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <h3 className="font-display text-base font-semibold text-zinc-100">
          Configuration Backups & Atomic Restore ({backups.length})
        </h3>
        <p className="mt-1 text-xs text-zinc-400">
          Hash-verified original bytes.
        </p>

        {backups.length === 0 ? (
          <div className="mt-4 rounded-lg border border-zinc-800 bg-black p-4 font-mono text-xs text-zinc-500">
            No configuration backups yet.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-black">
            {backups.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-4 p-3.5 text-xs">
                <div>
                  <div className="font-semibold text-zinc-100">
                    {b.summary} · <span className="font-mono text-coral-400">{b.target}</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-zinc-500">
                    before {b.beforeHash} → after {b.afterHash}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRestoreBackup(b)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-medium text-zinc-200 hover:bg-zinc-900 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restore Original</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBackups((prev) => prev.filter((item) => item.id !== b.id))}
                    aria-label={`Delete backup ${b.summary}`}
                    className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 hover:border-red-500/40 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
