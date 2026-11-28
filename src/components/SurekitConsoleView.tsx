import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  Search,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { DRAWER_ORDER, MENU_CATEGORIES, SUREKIT_TOOLS } from '../data/surekitCommands';
import type {
  AnalyzedPackage,
  LastResultEntry,
  SurekitTool,
  ToolboxDrawer,
  ToolboxRisk,
} from '../types/optimizer';

interface SurekitConsoleViewProps {
  projectName: string;
  rawPackageJson: string;
  packages: AnalyzedPackage[];
  lastResults: LastResultEntry[];
  recentProjects: string[];
  onRecordResult: (entry: LastResultEntry) => void;
  onClearHistory: () => void;
  onUpdatePackageJson: (nextJson: string, summary: string) => void;
  onOpenProjectSwitcher: () => void;
  onJumpToConfigEditor: () => void;
  onJumpToBulkCleanup: () => void;
  onRequestRemovePackage: (pkg: AnalyzedPackage) => void;
}

type BottomTab = 'output' | 'findings' | 'history';

export const SurekitConsoleView: React.FC<SurekitConsoleViewProps> = ({
  projectName,
  rawPackageJson,
  packages,
  lastResults,
  recentProjects,
  onRecordResult,
  onClearHistory,
  onUpdatePackageJson,
  onOpenProjectSwitcher,
  onJumpToConfigEditor,
  onJumpToBulkCleanup,
  onRequestRemovePackage,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedToolId, setSelectedToolId] = useState<string>(SUREKIT_TOOLS[0].id);
  const [bottomTab, setBottomTab] = useState<BottomTab>('output');
  const [inspectedHistoryId, setInspectedHistoryId] = useState<string | null>(null);
  const [inputValues, setInputValues] = useState<Record<string, string>>({});
  const [copiedOutput, setCopiedOutput] = useState(false);

  const [pendingConfirmTool, setPendingConfirmTool] = useState<SurekitTool | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Number all 44 tools deterministically 001..044
  const numberedTools = useMemo(
    () =>
      SUREKIT_TOOLS.map((tool, index) => ({
        ...tool,
        codeNum: String(index + 1).padStart(3, '0'),
      })),
    []
  );

  const categoryGroups = useMemo(() => {
    return [
      {
        heading: 'Views',
        items: [
          { id: 'all', label: 'All commands', badge: String(numberedTools.length) },
          {
            id: 'safe-checks',
            label: 'Read-only checks',
            badge: String(numberedTools.filter((t) => !t.requiresConfirmation).length),
          },
        ],
      },
      {
        heading: 'Drawers',
        items: DRAWER_ORDER.map((d) => ({
          id: `drawer:${d.id}`,
          label: d.label,
          badge: String(numberedTools.filter((t) => t.drawer === d.id).length),
        })),
      },
      {
        heading: 'Menus 1–11',
        items: MENU_CATEGORIES.map((m) => ({
          id: `cat:${m.number}`,
          label: `${m.number}. ${m.title}`,
          badge:
            m.number === 10
              ? String(numberedTools.length)
              : String(numberedTools.filter((t) => t.categoryNumber === m.number).length),
        })),
      },
    ];
  }, [numberedTools]);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return numberedTools.filter((t) => {
      if (selectedCategory === 'safe-checks' && t.requiresConfirmation) return false;
      if (selectedCategory.startsWith('drawer:')) {
        const drawer = selectedCategory.replace('drawer:', '') as ToolboxDrawer;
        if (t.drawer !== drawer) return false;
      } else if (selectedCategory.startsWith('cat:')) {
        const catNum = Number(selectedCategory.replace('cat:', ''));
        if (catNum !== 10 && t.categoryNumber !== catNum) return false;
      }
      if (!q) return true;
      return (
        t.codeNum.includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.drawer.toLowerCase().includes(q) ||
        t.risk.toLowerCase().includes(q)
      );
    });
  }, [numberedTools, selectedCategory, search]);

  const selectedTool = useMemo(
    () =>
      filteredTools.find((t) => t.id === selectedToolId) ??
      filteredTools[0] ??
      numberedTools.find((t) => t.id === selectedToolId) ??
      numberedTools[0],
    [filteredTools, numberedTools, selectedToolId]
  );

  // Initialize default input values when tool selection changes
  useEffect(() => {
    if (!selectedTool?.requiresInput) return;
    setInputValues((prev) => {
      const next = { ...prev };
      for (const field of selectedTool.requiresInput ?? []) {
        const key = `${selectedTool.id}:${field.label}`;
        if (next[key] === undefined && field.defaultValue !== undefined) {
          next[key] = field.defaultValue;
        }
      }
      return next;
    });
  }, [selectedTool]);

  const cancelPendingReview = () => {
    if (!pendingConfirmTool) return;
    onRecordResult({
      id: `${Date.now()}`,
      title: pendingConfirmTool.name,
      status: 'Cancelled',
      code: null,
      output: 'Cancelled before confirmation. No command was run.',
      folder: projectName,
      time: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
    setPendingConfirmTool(null);
  };

  // Keyboard shortcuts: / focuses search, Escape clears search or closes review modal, ArrowUp/ArrowDown cycles catalog
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingConfirmTool) {
          e.preventDefault();
          cancelPendingReview();
          return;
        }
        if (document.activeElement === searchInputRef.current && search) {
          e.preventDefault();
          setSearch('');
        }
        return;
      }

      if (pendingConfirmTool) return;

      const target = e.target as HTMLElement | null;
      const inOtherInput =
        target &&
        target !== searchInputRef.current &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === '/' && !inOtherInput && document.activeElement !== searchInputRef.current) {
        if (!e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          searchInputRef.current?.focus();
        }
        return;
      }

      if (
        (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
        !inOtherInput &&
        filteredTools.length > 0
      ) {
        e.preventDefault();
        const currentIdx = filteredTools.findIndex((t) => t.id === selectedTool?.id);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          currentIdx < 0
            ? 0
            : (currentIdx + delta + filteredTools.length) % filteredTools.length;
        setSelectedToolId(filteredTools[nextIdx].id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [filteredTools, pendingConfirmTool, search, selectedTool]);

  const activeOutputResult =
    (inspectedHistoryId ? lastResults.find((r) => r.id === inspectedHistoryId) : null) ??
    lastResults[0] ??
    null;

  const riskColor = (risk: ToolboxRisk) => {
    switch (risk) {
      case 'CHECK':
      case 'LOCAL':
        return 'text-coral-400';
      case 'CHANGE':
        return 'text-emerald-400';
      case 'RUN':
        return 'text-emerald-300';
      case 'ADMIN':
        return 'text-red-400';
    }
  };

  const executeToolHandler = async (tool: SurekitTool & { codeNum: string }) => {
    if (['projectedit', 'npmedit', 'restore'].includes(tool.handler)) {
      onJumpToConfigEditor();
      return;
    }
    if (tool.handler === 'picker') {
      onOpenProjectSwitcher();
      return;
    }

    setIsExecuting(true);
    setBottomTab('output');
    setInspectedHistoryId(null);

    const collectedInputs: Record<string, string> = {};
    for (const field of tool.requiresInput ?? []) {
      collectedInputs[field.label] =
        inputValues[`${tool.id}:${field.label}`] ?? field.defaultValue ?? '';
    }

    try {
      const res = await fetch('/api/surekit/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handler: tool.handler,
          inputs: collectedInputs,
          rawPackageJson,
          projectName,
          recentProjects,
        }),
      });
      const data = (await res.json()) as {
        status: LastResultEntry['status'];
        code: number | null;
        output: string;
        folder: string;
        time: string;
        updatedPackageJson?: string;
      };
      if (data.updatedPackageJson) {
        onUpdatePackageJson(data.updatedPackageJson, `${tool.codeNum} · ${tool.name}`);
      }
      onRecordResult({
        id: `${Date.now()}`,
        title: `${tool.codeNum} · ${tool.name}`,
        status: data.status,
        code: data.code,
        output: data.output,
        folder: data.folder,
        time: data.time,
      });
    } catch {
      onRecordResult({
        id: `${Date.now()}`,
        title: `${tool.codeNum} · ${tool.name}`,
        status: 'Error',
        code: 1,
        output: 'Failed to communicate with local NPM Optimizer server.',
        folder: projectName,
        time: new Date().toISOString().replace('T', ' ').slice(0, 19),
      });
    } finally {
      setIsExecuting(false);
    }
  };

  const handleRunClick = (tool: SurekitTool & { codeNum: string }) => {
    if (['projectedit', 'npmedit', 'restore'].includes(tool.handler)) {
      onJumpToConfigEditor();
      return;
    }
    if (tool.handler === 'picker') {
      onOpenProjectSwitcher();
      return;
    }
    if (tool.requiresConfirmation) {
      setConfirmText('');
      setConfirmError(null);
      setPendingConfirmTool(tool);
    } else {
      executeToolHandler(tool);
    }
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingConfirmTool) return;
    if (confirmText.trim() !== 'YES') {
      setConfirmError('Only exact uppercase YES approves this command. Anything else cancels.');
      return;
    }
    const target = pendingConfirmTool as SurekitTool & { codeNum: string };
    setPendingConfirmTool(null);
    executeToolHandler(target);
  };

  const handleCopyOutput = async () => {
    const text = activeOutputResult
      ? `[${activeOutputResult.status}] ${activeOutputResult.title}\n${activeOutputResult.output}`
      : 'NPM-OPTIMIZER> ready';
    try {
      await navigator.clipboard.writeText(text);
      setCopiedOutput(true);
      setTimeout(() => setCopiedOutput(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleExportOutput = (format: 'txt' | 'json') => {
    const content =
      format === 'txt'
        ? activeOutputResult
          ? `[${activeOutputResult.status}] ${activeOutputResult.title}\nTime: ${activeOutputResult.time}\nFolder: ${activeOutputResult.folder}\n\n${activeOutputResult.output}`
          : 'NPM-OPTIMIZER> ready\nNo command output recorded yet.'
        : JSON.stringify(
            {
              project: projectName,
              lastResult: activeOutputResult,
              historyCount: lastResults.length,
            },
            null,
            2
          );

    const blob = new Blob([content], {
      type: format === 'txt' ? 'text/plain' : 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `npm-optimizer-output.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const flaggedPackages = packages.filter((p) => p.status !== 'active');

  return (
    <div className="space-y-4">
      {/* Console Title Row */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div>
          <div className="font-mono text-2xl sm:text-3xl font-bold tracking-wider text-coral-400">
            NPM OPTIMIZER
          </div>
          <div className="mt-1 font-mono text-[11px] uppercase tracking-widest text-zinc-500">
            {projectName.toUpperCase()} · PRESS / TO SEARCH · ↑↓ TO BROWSE
          </div>
        </div>
        <div className="font-mono text-xs tabular-nums text-zinc-400">
          <span className="text-emerald-400">{numberedTools.length}</span> COMMANDS
          <span className="mx-2 text-zinc-700">/</span>
          <span className="text-coral-400">{numberedTools.length} CONNECTED</span>
        </div>
      </div>

      {/* Top NPM-OPTIMIZER> Search Bar */}
      <div className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 transition-colors focus-within:border-coral-500/70">
        <span className="font-mono text-sm font-semibold text-coral-400 shrink-0">
          NPM-OPTIMIZER&gt;
        </span>
        <div className="relative flex-1 min-w-0">
          <Search className="sr-only" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && selectedTool) {
                e.preventDefault();
                handleRunClick(selectedTool);
              }
            }}
            placeholder="Search by name, ID (001–044), drawer, or risk..."
            aria-label="Search NPM Optimizer commands"
            className="w-full bg-transparent font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden sm:inline font-mono text-[11px] text-zinc-500">/ · ESC</span>
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="font-mono text-xs text-zinc-300 hover:text-coral-400 cursor-pointer"
            >
              CLEAR
            </button>
          )}
        </div>
      </div>

      {/* 3-Column Master-Detail Command Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Column: CATEGORIES */}
        <section
          aria-label="Command categories"
          className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 lg:col-span-3 overflow-hidden"
        >
          <div className="border-b border-zinc-800/80 px-4 py-2.5 font-mono text-xs font-medium text-zinc-400">
            CATEGORIES
          </div>
          <div className="max-h-[400px] overflow-y-auto p-2 space-y-3">
            {categoryGroups.map((group) => (
              <div key={group.heading} className="space-y-0.5">
                <div className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  {group.heading}
                </div>
                {group.items.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-coral-950/75 text-zinc-100 font-semibold ring-1 ring-inset ring-coral-500/40'
                          : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                      }`}
                    >
                      <span className="truncate pr-2">{cat.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums shrink-0 ${
                          active ? 'text-coral-300' : 'text-zinc-500'
                        }`}
                      >
                        {cat.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* Middle Column: COMMAND CATALOG */}
        <section
          aria-label="Command catalog"
          className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 lg:col-span-5 overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-2.5">
            <span className="font-mono text-xs font-medium text-zinc-400">COMMAND CATALOG</span>
            <span className="font-mono text-xs font-medium text-coral-400 tabular-nums">
              {filteredTools.length} MATCHES
            </span>
          </div>

          <div className="max-h-[400px] overflow-y-auto divide-y divide-zinc-900/90">
            {filteredTools.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500 space-y-2">
                <p>No commands match &quot;{search}&quot;.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategory('all');
                  }}
                  className="rounded-md border border-zinc-800 bg-black px-3 py-1 text-zinc-300 hover:border-coral-500/60 hover:text-coral-300 cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              filteredTools.map((tool) => {
                const isSelected = selectedTool?.id === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setSelectedToolId(tool.id)}
                    onDoubleClick={() => {
                      setSelectedToolId(tool.id);
                      handleRunClick(tool);
                    }}
                    className={`flex w-full items-start gap-3.5 px-4 py-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-coral-950/60 ring-1 ring-inset ring-coral-500/35'
                        : 'hover:bg-zinc-900/70'
                    }`}
                  >
                    <span className="font-mono text-sm font-semibold text-emerald-400 tabular-nums pt-0.5 shrink-0">
                      {tool.codeNum}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-zinc-100 truncate">{tool.name}</div>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[11px]">
                        <span className={riskColor(tool.risk)}>{tool.risk}</span>
                        <span className="text-zinc-700" aria-hidden="true">
                          /
                        </span>
                        <span className="text-zinc-400 truncate">{tool.drawer}</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: COMMAND DETAILS */}
        <section
          aria-label="Command details"
          className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-5 lg:col-span-4 min-w-0"
        >
          {selectedTool && (
            <>
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
                  <span className="font-mono text-xs font-medium text-zinc-400">
                    COMMAND DETAILS
                  </span>
                  <span className={`font-mono text-xs font-semibold ${riskColor(selectedTool.risk)}`}>
                    {selectedTool.risk}
                  </span>
                </div>

                <div>
                  <div className="font-mono text-3xl font-bold text-emerald-400 tabular-nums">
                    {selectedTool.codeNum}
                  </div>
                  <h2 className="mt-2 font-display text-lg font-semibold text-zinc-100">
                    {selectedTool.name}
                  </h2>
                  <div className="mt-1 font-mono text-xs text-coral-400">
                    Menu {selectedTool.categoryNumber}: {selectedTool.categoryTitle} ·{' '}
                    {selectedTool.drawer}
                  </div>
                </div>

                <p className="text-xs text-zinc-300 leading-relaxed">{selectedTool.description}</p>

                {/* Dynamic Parameter Inputs */}
                {selectedTool.requiresInput && selectedTool.requiresInput.length > 0 && (
                  <div className="space-y-2.5 border-t border-zinc-800/80 pt-3">
                    {selectedTool.requiresInput.map((field) => {
                      const fieldKey = `${selectedTool.id}:${field.label}`;
                      const val = inputValues[fieldKey] ?? field.defaultValue ?? '';
                      return (
                        <div key={field.label}>
                          <label
                            htmlFor={`tool-input-${fieldKey}`}
                            className="block font-mono text-[11px] text-zinc-400 mb-1"
                          >
                            {field.label}
                          </label>
                          {field.inputType === 'select' && field.options ? (
                            <select
                              id={`tool-input-${fieldKey}`}
                              value={val}
                              onChange={(e) =>
                                setInputValues((prev) => ({ ...prev, [fieldKey]: e.target.value }))
                              }
                              className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-1.5 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                            >
                              {field.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              id={`tool-input-${fieldKey}`}
                              type="text"
                              value={val}
                              onChange={(e) =>
                                setInputValues((prev) => ({ ...prev, [fieldKey]: e.target.value }))
                              }
                              placeholder={field.placeholder}
                              className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-coral-500 focus:outline-none"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-5 pt-3 border-t border-zinc-800/80">
                <button
                  type="button"
                  disabled={isExecuting}
                  onClick={() => handleRunClick(selectedTool)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-coral-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-coral-500 disabled:opacity-50 cursor-pointer"
                >
                  <span>
                    {isExecuting
                      ? 'Running...'
                      : ['projectedit', 'npmedit', 'restore'].includes(selectedTool.handler)
                      ? `Open Config Editor (${selectedTool.codeNum})`
                      : `Run ${selectedTool.codeNum}`}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                {selectedTool.requiresConfirmation && (
                  <p className="mt-2 text-center font-mono text-[11px] text-emerald-400">
                    Exact YES review required
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Bottom Console: OUTPUT | FINDINGS | HISTORY */}
      <section
        aria-label="Command output console"
        className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 px-4 py-2.5">
          <div className="flex items-center gap-5">
            {(
              [
                { id: 'output', label: 'OUTPUT' },
                { id: 'findings', label: `FINDINGS (${flaggedPackages.length})` },
                { id: 'history', label: `HISTORY (${lastResults.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBottomTab(tab.id)}
                className={`border-b-2 pb-1.5 pt-1 font-mono text-xs font-medium transition-colors cursor-pointer ${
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
            {bottomTab === 'history' && lastResults.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setInspectedHistoryId(null);
                  onClearHistory();
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-black px-2.5 py-1 font-mono text-[11px] text-zinc-400 hover:border-red-500/50 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyOutput}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-black px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:border-coral-500/60 hover:text-coral-300 cursor-pointer"
            >
              {copiedOutput ? (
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
            <button
              type="button"
              onClick={() => handleExportOutput('txt')}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-black px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:border-coral-500/60 hover:text-coral-300 cursor-pointer"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>TXT</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportOutput('json')}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-black px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:border-coral-500/60 hover:text-coral-300 cursor-pointer"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        <div data-testid="surekit-console-panel" className="p-4 font-mono text-xs bg-black">
          {bottomTab === 'output' && (
            <div className="space-y-2">
              {activeOutputResult ? (
                <>
                  <div className="flex flex-wrap items-center gap-3 text-zinc-400">
                    <span className="text-coral-400">NPM-OPTIMIZER&gt;</span>
                    <span className="text-zinc-100">{activeOutputResult.title}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        activeOutputResult.status === 'Success' ||
                        activeOutputResult.status === 'Returned'
                          ? 'text-emerald-400'
                          : activeOutputResult.status === 'Cancelled'
                          ? 'text-zinc-400'
                          : 'text-red-400'
                      }
                    >
                      [{activeOutputResult.status}]
                    </span>
                    {activeOutputResult.code !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>exit {activeOutputResult.code}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{activeOutputResult.time}</span>
                  </div>
                  <pre className="max-h-52 overflow-auto whitespace-pre-wrap break-words text-zinc-200 leading-relaxed pt-1">
                    {activeOutputResult.output}
                  </pre>
                </>
              ) : (
                <div className="space-y-1.5 text-zinc-400">
                  <div className="text-coral-400">NPM-OPTIMIZER&gt; ready</div>
                  <p>Pick a command or press Enter to run.</p>
                </div>
              )}
            </div>
          )}

          {bottomTab === 'findings' && (
            <div className="space-y-3">
              {flaggedPackages.length === 0 ? (
                <div className="flex items-center gap-2 text-emerald-400">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Zero unused or redundant packages in {projectName}.</span>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-zinc-300">
                      {flaggedPackages.length} flagged packages in {projectName}.
                    </span>
                    <button
                      type="button"
                      onClick={onJumpToBulkCleanup}
                      className="rounded-md bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                    >
                      Review All in Dependencies
                    </button>
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-zinc-900">
                    {flaggedPackages.map((p) => (
                      <div key={p.name} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0 truncate">
                          <span className="text-zinc-100">{p.name}</span>
                          <span className="ml-2 text-zinc-500">{p.version}</span>
                          <span className="mx-2 text-zinc-700">·</span>
                          <span
                            className={
                              p.status === 'unused' ? 'text-red-400' : 'text-emerald-400'
                            }
                          >
                            {p.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-emerald-400 tabular-nums">
                            {p.diskMb.toFixed(1)} MB
                          </span>
                          <button
                            type="button"
                            onClick={() => onRequestRemovePackage(p)}
                            aria-label={`Remove ${p.name} from findings`}
                            className="rounded border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[11px] text-red-300 hover:bg-red-500/20 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {bottomTab === 'history' && (
            <div className="max-h-48 overflow-y-auto divide-y divide-zinc-900">
              {lastResults.length === 0 ? (
                <div className="text-zinc-500">No commands run yet.</div>
              ) : (
                lastResults.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setInspectedHistoryId(entry.id);
                      setBottomTab('output');
                    }}
                    className="flex w-full items-center justify-between gap-4 py-2 text-left transition-colors hover:bg-zinc-900/70 px-2 rounded cursor-pointer"
                  >
                    <div className="min-w-0 truncate">
                      <span
                        className={`mr-2 ${
                          entry.status === 'Success' || entry.status === 'Returned'
                            ? 'text-emerald-400'
                            : entry.status === 'Cancelled'
                            ? 'text-zinc-400'
                            : 'text-red-400'
                        }`}
                      >
                        [{entry.status}]
                      </span>
                      <span className="text-zinc-200">{entry.title}</span>
                    </div>
                    <span className="text-zinc-500 shrink-0 tabular-nums">{entry.time}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {/* Exact YES Confirmation Modal */}
      {pendingConfirmTool && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="surekit-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) cancelPendingReview();
          }}
        >
          <div className="w-full max-w-lg rounded-xl border border-emerald-500/50 bg-zinc-950 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <h3 id="surekit-confirm-title" className="font-mono text-sm font-semibold text-emerald-300">
                  REVIEW | {pendingConfirmTool.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={cancelPendingReview}
                aria-label="Cancel command review"
                className="rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleConfirmSubmit} className="p-5 space-y-4">
              <div className="rounded-lg border border-zinc-800 bg-black p-3.5 font-mono text-xs text-zinc-300 space-y-1.5">
                <div>
                  <span className="text-zinc-500">Project: </span>
                  <span className="text-zinc-100">{projectName}</span>
                </div>
                <div>
                  <span className="text-zinc-500">Risk: </span>
                  <span className="text-emerald-400">{pendingConfirmTool.risk}</span>
                </div>
                <p className="text-zinc-400 pt-1">{pendingConfirmTool.description}</p>
              </div>

              <div>
                <label
                  htmlFor="surekit-yes-input"
                  className="block font-mono text-xs font-medium text-zinc-200 mb-1.5"
                >
                  Type exact uppercase <span className="text-emerald-400">YES</span> to proceed
                </label>
                <input
                  id="surekit-yes-input"
                  type="text"
                  autoFocus
                  value={confirmText}
                  onChange={(e) => {
                    setConfirmText(e.target.value);
                    setConfirmError(null);
                  }}
                  placeholder="YES"
                  className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2 font-mono text-sm text-zinc-100 focus:border-coral-500 focus:outline-none"
                />
                {confirmError && (
                  <p role="alert" className="mt-1.5 text-xs text-red-400">
                    {confirmError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={cancelPendingReview}
                  className="rounded-lg border border-zinc-700 bg-black px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-coral-600 px-4 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
                >
                  <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Confirm & Execute</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

