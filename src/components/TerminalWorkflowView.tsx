import React, { useState } from 'react';
import { Check, Copy, Download, Play, Terminal } from 'lucide-react';
import type { AnalyzedPackage, PackageManager } from '../types/optimizer';
import { generateTerminalCommand } from '../utils/analyzer';

interface TerminalWorkflowViewProps {
  packageManager: PackageManager;
  onChangeManager: (manager: PackageManager) => void;
  removablePackages: AnalyzedPackage[];
  rawPackageJson: string;
  projectName: string;
}

const DEFAULT_LOG =
  'Ready. Select a quick command below or enter an NPM Optimizer CLI command (use ↑/↓ for command history).';

export const TerminalWorkflowView: React.FC<TerminalWorkflowViewProps> = ({
  packageManager,
  onChangeManager,
  removablePackages,
  rawPackageJson,
  projectName,
}) => {
  const [dryRun, setDryRun] = useState(true);
  const [pruneCache, setPruneCache] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cliInput, setCliInput] = useState('npm-optimizer scan --dry-run');
  const [cmdHistory, setCmdHistory] = useState<string[]>(['npm-optimizer scan --dry-run']);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [terminalLog, setTerminalLog] = useState<string>(DEFAULT_LOG);
  const [isRunningCli, setIsRunningCli] = useState(false);

  const removableNames = removablePackages.map((p) => p.name);
  const generatedCmd = generateTerminalCommand(removableNames, packageManager, {
    dryRun,
    pruneCache,
  });

  const ciYaml = `name: NPM Optimizer Dependency Audit
on:
  pull_request:
    paths:
      - 'package.json'
      - 'package-lock.json'
      - 'pnpm-lock.yaml'
jobs:
  dependency-hygiene:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: ${packageManager === 'npm' ? 'npm ci' : `${packageManager} install --frozen-lockfile`}
      - run: npx npm-optimizer ci --fail-on-unused`;

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const downloadManifest = () => {
    const blob = new Blob([rawPackageJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName || 'project'}.package.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const executeCli = async (commandToRun: string) => {
    const trimmed = commandToRun.trim();
    if (!trimmed) return;
    setIsRunningCli(true);
    setCliInput(trimmed);
    setCmdHistory((prev) => [trimmed, ...prev.filter((c) => c !== trimmed)].slice(0, 25));
    setHistoryCursor(-1);
    try {
      const res = await fetch('/api/cli/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: trimmed,
          manager: packageManager,
          removableNames,
          rawPackageJson,
        }),
      });
      const data = (await res.json()) as { output?: string; durationMs?: number; error?: string };
      if (!res.ok) {
        setTerminalLog(`Error: ${data.error ?? 'Command execution failed'}`);
      } else {
        setTerminalLog(`${data.output}\n\nCompleted in ${data.durationMs ?? 15}ms`);
      }
    } catch {
      setTerminalLog('Network error communicating with local NPM Optimizer server.');
    } finally {
      setIsRunningCli(false);
    }
  };

  const handleCliKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
      e.preventDefault();
      const nextIdx = Math.min(cmdHistory.length - 1, historyCursor + 1);
      setHistoryCursor(nextIdx);
      setCliInput(cmdHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyCursor <= 0) {
        setHistoryCursor(-1);
        setCliInput('');
      } else {
        const nextIdx = historyCursor - 1;
        setHistoryCursor(nextIdx);
        setCliInput(cmdHistory[nextIdx]);
      }
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              CLI Pipeline
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Generate uninstall, dedupe, and prune commands.
            </p>
          </div>

          <div
            className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-black p-1"
            role="group"
            aria-label="Select package manager"
          >
            {(['npm', 'pnpm', 'yarn', 'bun'] as PackageManager[]).map((mgr) => (
              <button
                key={mgr}
                type="button"
                onClick={() => onChangeManager(mgr)}
                className={`rounded-md px-3.5 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  packageManager === mgr
                    ? 'bg-coral-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {mgr}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-6">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={dryRun}
              onChange={(e) => setDryRun(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-600 bg-zinc-950 accent-coral-500"
            />
            <span>Include --dry-run</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pruneCache}
              onChange={(e) => setPruneCache(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-600 bg-zinc-950 accent-coral-500"
            />
            <span>Append dedupe & prune</span>
          </label>
        </div>

        <div className="mt-4 rounded-lg border border-zinc-800 bg-black p-4">
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="text-xs text-zinc-400">
              Generated {packageManager} command ({removableNames.length} queued)
            </span>
            <button
              type="button"
              onClick={() => copyText('generated-cmd', generatedCmd)}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-900 cursor-pointer"
            >
              {copiedId === 'generated-cmd' ? (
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
          <pre className="whitespace-pre-wrap break-words font-mono text-xs text-coral-300 leading-relaxed">
            {generatedCmd}
          </pre>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-4 w-4 text-coral-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              CLI Dry-Run Sandbox
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              'npm-optimizer scan --dry-run',
              'npm-optimizer clean --dry-run',
              'npm-optimizer ci --fail-on-unused',
              'npm-optimizer doctor',
              'npm run lint',
            ].map((presetCmd) => (
              <button
                key={presetCmd}
                type="button"
                onClick={() => executeCli(presetCmd)}
                className="rounded-md border border-zinc-800 bg-black px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition-colors hover:border-coral-600/70 hover:text-coral-300 cursor-pointer"
              >
                {presetCmd}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            executeCli(cliInput);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <span
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-coral-400"
              aria-hidden="true"
            >
              $
            </span>
            <input
              type="text"
              value={cliInput}
              onChange={(e) => {
                setCliInput(e.target.value);
                setHistoryCursor(-1);
              }}
              onKeyDown={handleCliKeyDown}
              aria-label="CLI command input"
              className="w-full rounded-lg border border-zinc-800 bg-black py-2.5 pl-7 pr-3 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isRunningCli}
            className="inline-flex items-center gap-1.5 rounded-lg bg-coral-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-coral-500 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isRunningCli ? 'Running...' : 'Run Command'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTerminalLog(DEFAULT_LOG)}
            className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear
          </button>
        </form>

        <pre
          data-testid="cli-sandbox-output"
          className="mt-3 min-h-[130px] overflow-x-auto rounded-lg border border-zinc-800 bg-black p-4 font-mono text-xs text-zinc-200 leading-relaxed"
        >
          {terminalLog}
        </pre>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-base font-semibold text-zinc-100">
              Active package.json
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyText('pkg-json', rawPackageJson)}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-900 cursor-pointer"
              >
                {copiedId === 'pkg-json' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedId === 'pkg-json' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={downloadManifest}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-900 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download</span>
              </button>
            </div>
          </div>
          <pre className="max-h-64 flex-1 overflow-auto rounded-lg border border-zinc-800 bg-black p-3 font-mono text-[11px] text-zinc-300">
            {rawPackageJson}
          </pre>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-base font-semibold text-zinc-100">
              GitHub Actions CI
            </h3>
            <button
              type="button"
              onClick={() => copyText('ci-yaml', ciYaml)}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-900 cursor-pointer"
            >
              {copiedId === 'ci-yaml' ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedId === 'ci-yaml' ? 'Copied' : 'Copy YAML'}</span>
            </button>
          </div>
          <pre className="max-h-64 flex-1 overflow-auto rounded-lg border border-zinc-800 bg-black p-3 font-mono text-[11px] text-coral-300">
            {ciYaml}
          </pre>
        </section>
      </div>
    </div>
  );
};
