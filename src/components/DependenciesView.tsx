import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  Eye,
  Info,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnalyzedPackage,
  PackageManager,
  PackageStatus,
  SkillLevelMode,
} from '../types/optimizer';
import { generateTerminalCommand } from '../utils/analyzer';

interface DependenciesViewProps {
  packages: AnalyzedPackage[];
  skillMode: SkillLevelMode;
  onChangeSkillMode: (mode: SkillLevelMode) => void;
  packageManager: PackageManager;
  onRequestBulkRemove: (packages: AnalyzedPackage[]) => void;
}

type FilterStatus = 'all' | PackageStatus;
type SortKey = 'priority' | 'disk' | 'gzip' | 'imports' | 'name';

export const DependenciesView: React.FC<DependenciesViewProps> = ({
  packages,
  skillMode,
  onChangeSkillMode,
  packageManager,
  onRequestBulkRemove,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [sortBy, setSortBy] = useState<SortKey>('priority');
  const [selectedNames, setSelectedNames] = useState<Set<string>>(new Set());
  const [inspectedPkg, setInspectedPkg] = useState<AnalyzedPackage | null>(null);

  // Prune selectedNames when packages are removed
  useEffect(() => {
    const valid = new Set(packages.map((p) => p.name));
    setSelectedNames((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const n of prev) {
        if (valid.has(n)) next.add(n);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [packages]);

  // Close inspector slide-over on Escape
  useEffect(() => {
    if (!inspectedPkg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspectedPkg(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectedPkg]);

  const counts = useMemo(() => {
    return {
      all: packages.length,
      unused: packages.filter((p) => p.status === 'unused').length,
      redundant: packages.filter((p) => p.status === 'redundant').length,
      'heavy-alt': packages.filter((p) => p.status === 'heavy-alt').length,
      active: packages.filter((p) => p.status === 'active').length,
    };
  }, [packages]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = packages.filter((pkg) => {
      if (statusFilter !== 'all' && pkg.status !== statusFilter) return false;
      if (q) {
        const statusLabel = pkg.status === 'heavy-alt' ? 'heavy alt heavy-alt' : pkg.status;
        const matches =
          pkg.name.toLowerCase().includes(q) ||
          pkg.version.toLowerCase().includes(q) ||
          statusLabel.includes(q) ||
          pkg.reason.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    const priorityMap: Record<PackageStatus, number> = {
      unused: 0,
      redundant: 1,
      'heavy-alt': 2,
      active: 3,
    };

    return [...list].sort((a, b) => {
      if (sortBy === 'disk') return b.diskMb - a.diskMb;
      if (sortBy === 'gzip') return b.gzipKb - a.gzipKb;
      if (sortBy === 'imports') return b.importCount - a.importCount;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return priorityMap[a.status] - priorityMap[b.status] || b.diskMb - a.diskMb;
    });
  }, [packages, search, statusFilter, sortBy]);

  const removablePackages = useMemo(
    () => packages.filter((p) => p.status === 'unused' || p.status === 'redundant'),
    [packages]
  );

  const reclaimableTotals = useMemo(() => {
    const disk = removablePackages.reduce((s, p) => s + p.diskMb, 0);
    const gzip = removablePackages.reduce((s, p) => s + p.gzipKb, 0);
    return { disk, gzip };
  }, [removablePackages]);

  const selectedPackages = useMemo(
    () => packages.filter((p) => selectedNames.has(p.name)),
    [packages, selectedNames]
  );

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((pkg) => selectedNames.has(pkg.name));

  const toggleSelectAllFiltered = () => {
    const next = new Set(selectedNames);
    if (allFilteredSelected) {
      filtered.forEach((p) => next.delete(p.name));
    } else {
      filtered.forEach((p) => next.add(p.name));
    }
    setSelectedNames(next);
  };

  const togglePackage = (name: string) => {
    const next = new Set(selectedNames);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setSelectedNames(next);
  };

  const renderStatusLabel = (status: PackageStatus) => {
    switch (status) {
      case 'unused':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Unused</span>
          </span>
        );
      case 'redundant':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Redundant</span>
          </span>
        );
      case 'heavy-alt':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Heavy Alt</span>
          </span>
        );
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-coral-400">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Active</span>
          </span>
        );
    }
  };

  const isFiltered = Boolean(search.trim()) || statusFilter !== 'all';

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-black p-1 border border-zinc-800">
            {(
              [
                { key: 'all', label: `All (${counts.all})` },
                { key: 'unused', label: `Unused (${counts.unused})` },
                { key: 'redundant', label: `Redundant (${counts.redundant})` },
                { key: 'heavy-alt', label: `Heavy (${counts['heavy-alt']})` },
                { key: 'active', label: `Active (${counts.active})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-coral-950/90 text-coral-300 ring-1 ring-inset ring-coral-500/40'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden xl:flex items-center gap-2 font-mono text-xs text-zinc-400 tabular-nums">
              <span className="text-emerald-400">{reclaimableTotals.disk.toFixed(1)} MB</span>
              <span aria-hidden="true">·</span>
              <span className="text-coral-400">{reclaimableTotals.gzip.toFixed(1)} kB gzip</span>
              <span>reclaimable</span>
            </div>

            <div
              className="flex items-center gap-1 rounded-lg bg-black p-1 border border-zinc-800"
              role="group"
              aria-label="Row density"
            >
              <button
                type="button"
                onClick={() => onChangeSkillMode('guided')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  skillMode === 'guided'
                    ? 'bg-coral-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Guided
              </button>
              <button
                type="button"
                onClick={() => onChangeSkillMode('expert')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  skillMode === 'expert'
                    ? 'bg-coral-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Compact
              </button>
            </div>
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
                placeholder="Search by name, status, or version..."
                aria-label="Filter dependencies by name, status, or version"
                className="w-full rounded-lg border border-zinc-800 bg-black py-2 pl-9 pr-8 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-coral-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear dependency search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="dep-sort" className="text-xs text-zinc-400 whitespace-nowrap">
                Sort
              </label>
              <select
                id="dep-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs font-medium text-zinc-200 focus:border-coral-500 focus:outline-none cursor-pointer"
              >
                <option value="priority">Cleanup Priority</option>
                <option value="disk">Disk Footprint (MB)</option>
                <option value="gzip">Bundle Size (kB)</option>
                <option value="imports">Import Count</option>
                <option value="name">Alphabetical (A–Z)</option>
              </select>
            </div>

            {isFiltered && (
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                Showing <span className="text-emerald-400">{filtered.length}</span> of {packages.length}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedPackages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onRequestBulkRemove(selectedPackages);
                  setSelectedNames(new Set());
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/25 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove Selected ({selectedPackages.length})</span>
              </button>
            )}

            <button
              type="button"
              disabled={removablePackages.length === 0}
              onClick={() => onRequestBulkRemove(removablePackages)}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bulk Remove Unused & Redundant ({removablePackages.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <CheckCircle2 className="h-8 w-8 text-coral-400" aria-hidden="true" />
            <h3 className="mt-3 font-display text-base font-semibold text-zinc-100">
              No matching packages
            </h3>
            <p className="mt-1 max-w-md text-xs text-zinc-400">
              {packages.length === 0
                ? 'Zero dependencies remaining.'
                : 'Clear search or switch filter back to All.'}
            </p>
            {isFiltered && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                }}
                className="mt-4 rounded-lg border border-zinc-700 bg-black px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-900 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-800 bg-black text-xs font-medium text-zinc-400">
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                      aria-label="Select all visible packages"
                      className="h-4 w-4 rounded border-zinc-600 bg-zinc-950 accent-coral-500 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSortBy('name')}
                      className={`inline-flex items-center gap-1 cursor-pointer hover:text-zinc-100 ${
                        sortBy === 'name' ? 'text-coral-400' : ''
                      }`}
                    >
                      <span>Package</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Scope</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSortBy('imports')}
                      className={`inline-flex items-center gap-1 cursor-pointer hover:text-zinc-100 ${
                        sortBy === 'imports' ? 'text-coral-400' : ''
                      }`}
                    >
                      <span>Imports</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSortBy('gzip')}
                      className={`inline-flex items-center gap-1 cursor-pointer hover:text-zinc-100 ${
                        sortBy === 'gzip' ? 'text-coral-400' : ''
                      }`}
                    >
                      <span>Gzip</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSortBy('disk')}
                      className={`inline-flex items-center gap-1 cursor-pointer hover:text-zinc-100 ${
                        sortBy === 'disk' ? 'text-coral-400' : ''
                      }`}
                    >
                      <span>Disk</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900 text-sm">
                {filtered.map((pkg) => {
                  const isChecked = selectedNames.has(pkg.name);
                  return (
                    <tr
                      key={`${pkg.scope}-${pkg.name}`}
                      className={`transition-colors hover:bg-zinc-900/60 ${
                        isChecked ? 'bg-coral-950/25' : ''
                      }`}
                    >
                      <td className="px-4 py-3 align-middle">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => togglePackage(pkg.name)}
                          aria-label={`Select ${pkg.name}`}
                          className="h-4 w-4 rounded border-zinc-600 bg-zinc-950 accent-coral-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-mono text-sm font-medium text-zinc-100">
                            {pkg.name}
                          </span>
                          <span className="font-mono text-xs text-zinc-500">{pkg.version}</span>
                          {pkg.recommendedAlternative && (
                            <span className="text-xs text-coral-400">
                              → {pkg.recommendedAlternative}
                            </span>
                          )}
                        </div>
                        {skillMode === 'guided' && (
                          <p className="mt-0.5 text-xs text-zinc-400">
                            {pkg.beginnerNote}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        {renderStatusLabel(pkg.status)}
                      </td>
                      <td className="px-4 py-3 align-middle font-mono text-xs text-zinc-400 whitespace-nowrap">
                        {pkg.scope === 'devDependencies' ? 'devDep' : 'runtime'}
                      </td>
                      <td className="px-4 py-3 align-middle text-right font-mono text-xs text-zinc-300 tabular-nums">
                        {pkg.importCount}
                      </td>
                      <td className="px-4 py-3 align-middle text-right font-mono text-xs text-zinc-300 tabular-nums whitespace-nowrap">
                        {pkg.gzipKb > 0 ? `${pkg.gzipKb.toFixed(1)} kB` : '0.0 kB'}
                      </td>
                      <td className="px-4 py-3 align-middle text-right font-mono text-xs text-zinc-200 tabular-nums whitespace-nowrap">
                        {pkg.diskMb.toFixed(1)} MB
                      </td>
                      <td className="px-4 py-3 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectedPkg(pkg)}
                            aria-label={`Inspect ${pkg.name}`}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-black px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Inspect</span>
                          </button>
                          {pkg.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => onRequestBulkRemove([pkg])}
                              aria-label={`Remove ${pkg.name}`}
                              className="inline-flex items-center rounded-md border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Package Inspector Slide-over */}
      {inspectedPkg && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspector-pkg-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectedPkg(null);
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
              <div>
                <h3 id="inspector-pkg-title" className="font-mono text-base font-semibold text-zinc-100">
                  {inspectedPkg.name}
                </h3>
                <p className="text-xs text-zinc-400">
                  {inspectedPkg.version} · {inspectedPkg.scope}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedPkg(null)}
                aria-label="Close package inspector"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-zinc-800 bg-black p-4">
                <div>
                  <div className="text-xs text-zinc-400">Disk Footprint</div>
                  <div className="mt-1 font-mono text-base font-semibold text-zinc-100 tabular-nums">
                    {inspectedPkg.diskMb.toFixed(1)} MB
                  </div>
                </div>
                <div>
                  <div className="text-xs text-zinc-400">Bundle Gzip</div>
                  <div className="mt-1 font-mono text-base font-semibold text-coral-400 tabular-nums">
                    {inspectedPkg.gzipKb.toFixed(1)} kB
                  </div>
                </div>
                <div>
                  <div className="text-xs text-zinc-400">Transitive Deps</div>
                  <div className="mt-1 font-mono text-base font-semibold text-zinc-100 tabular-nums">
                    {inspectedPkg.transitiveDeps}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-zinc-400">Est. Install</div>
                  <div className="mt-1 font-mono text-base font-semibold text-emerald-400 tabular-nums">
                    {inspectedPkg.installTimeMs} ms
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-medium text-zinc-300 mb-1.5">Diagnosis</h4>
                <p className="text-sm text-zinc-200">{inspectedPkg.reason}</p>
                <p className="mt-1.5 text-xs text-zinc-400">{inspectedPkg.beginnerNote}</p>
              </div>

              <div>
                <h4 className="text-xs font-medium text-zinc-300 mb-2">
                  Import Locations ({inspectedPkg.matchedFiles.length})
                </h4>
                {inspectedPkg.matchedFiles.length === 0 ? (
                  <p className="rounded-lg border border-zinc-800 bg-black p-3 text-xs text-zinc-400">
                    No direct imports found.
                  </p>
                ) : (
                  <ul className="space-y-1.5 rounded-lg border border-zinc-800 bg-black p-3 font-mono text-xs text-zinc-300">
                    {inspectedPkg.matchedFiles.map((file) => (
                      <li key={file} className="truncate">
                        {file}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h4 className="text-xs font-medium text-zinc-300 mb-2">
                  Uninstall Command ({packageManager})
                </h4>
                <pre className="whitespace-pre-wrap break-words rounded-lg border border-zinc-800 bg-black p-3 font-mono text-xs text-coral-300">
                  {generateTerminalCommand([inspectedPkg.name], packageManager)}
                </pre>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-zinc-800 px-6 py-4">
              <button
                type="button"
                onClick={() => setInspectedPkg(null)}
                className="rounded-lg border border-zinc-700 bg-black px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = inspectedPkg;
                  setInspectedPkg(null);
                  onRequestBulkRemove([target]);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
              >
                Queue for Removal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

