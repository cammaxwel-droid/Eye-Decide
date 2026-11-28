import React, { useMemo, useState } from 'react';
import { Activity, Pause, Play } from 'lucide-react';
import type { AnalyzedPackage, ProjectSummary, TelemetryPoint } from '../types/optimizer';

interface PerformanceChartProps {
  points: TelemetryPoint[];
  summary: ProjectSummary;
  packages?: AnalyzedPackage[];
  isLive: boolean;
  onToggleLive: () => void;
}

export const PerformanceChart: React.FC<PerformanceChartProps> = ({
  points,
  summary,
  packages = [],
  isLive,
  onToggleLive,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const chartDimensions = { width: 680, height: 236, padX: 42, padTop: 22, padBottom: 28 };
  const innerW = chartDimensions.width - chartDimensions.padX * 2;
  const innerH = chartDimensions.height - chartDimensions.padTop - chartDimensions.padBottom;

  const { loadPath, areaPath, maxLoad, minLoad, coords } = useMemo(() => {
    if (points.length === 0) {
      return { loadPath: '', areaPath: '', maxLoad: 100, minLoad: 0, coords: [] };
    }
    const loads = points.map((p) => p.bundleLoadMs);
    const maxVal = Math.max(80, Math.ceil(Math.max(...loads) * 1.15));
    const minVal = Math.max(0, Math.floor(Math.min(...loads) * 0.8));
    const span = Math.max(10, maxVal - minVal);

    const mapped = points.map((pt, idx) => {
      const x =
        points.length === 1
          ? chartDimensions.padX + innerW / 2
          : chartDimensions.padX + (idx / (points.length - 1)) * innerW;
      const y =
        chartDimensions.padTop + innerH - ((pt.bundleLoadMs - minVal) / span) * innerH;
      return { x, y, pt };
    });

    const line = mapped
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const baselineY = chartDimensions.padTop + innerH;
    const area =
      mapped.length > 0
        ? `${line} L ${mapped[mapped.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${mapped[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : '';

    return { loadPath: line, areaPath: area, maxLoad: maxVal, minLoad: minVal, coords: mapped };
  }, [points, innerW, innerH]);

  const activePoint =
    hoveredIndex !== null && points[hoveredIndex]
      ? points[hoveredIndex]
      : points[points.length - 1] ?? null;

  const hoveredCoord = hoveredIndex !== null && coords[hoveredIndex] ? coords[hoveredIndex] : null;

  const currentGzip = summary.totalGzipKb;
  const optimizedGzip = Math.max(0, Number((currentGzip - summary.reclaimableGzipKb).toFixed(1)));
  const savingsRatio = currentGzip > 0 ? Math.min(100, (summary.reclaimableGzipKb / currentGzip) * 100) : 0;

  const diskBreakdown = useMemo(() => {
    let activeMb = 0;
    let redundantMb = 0;
    let unusedMb = 0;
    if (packages.length > 0) {
      for (const pkg of packages) {
        if (pkg.status === 'unused') unusedMb += pkg.diskMb;
        else if (pkg.status === 'redundant') redundantMb += pkg.diskMb;
        else activeMb += pkg.diskMb;
      }
    } else {
      unusedMb = summary.reclaimableDiskMb;
      activeMb = Math.max(0, summary.totalDiskMb - summary.reclaimableDiskMb);
    }
    const total = Math.max(0.1, activeMb + redundantMb + unusedMb);
    return {
      activeMb: Number(activeMb.toFixed(1)),
      redundantMb: Number(redundantMb.toFixed(1)),
      unusedMb: Number(unusedMb.toFixed(1)),
      activePct: (activeMb / total) * 100,
      redundantPct: (redundantMb / total) * 100,
      unusedPct: (unusedMb / total) * 100,
    };
  }, [packages, summary.reclaimableDiskMb, summary.totalDiskMb]);

  const xAxisTicks = useMemo(() => {
    if (coords.length === 0) return [];
    if (coords.length === 1) return [{ x: coords[0].x, label: coords[0].pt.label, anchor: 'middle' as const }];
    const midIdx = Math.floor((coords.length - 1) / 2);
    const items: { x: number; label: string; anchor: 'start' | 'middle' | 'end' }[] = [
      { x: coords[0].x, label: coords[0].pt.label, anchor: 'start' },
      { x: coords[coords.length - 1].x, label: coords[coords.length - 1].pt.label, anchor: 'end' },
    ];
    if (coords.length >= 3) {
      items.splice(1, 0, {
        x: coords[midIdx].x,
        label: coords[midIdx].pt.label,
        anchor: 'middle',
      });
    }
    return items;
  }, [coords]);

  return (
    <section
      aria-label="Real-time performance telemetry"
      className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Activity className="h-4 w-4 text-coral-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              Real-Time Telemetry
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            Live parse latency, heap, and tree-shake rate.
          </p>
        </div>

        <div className="flex items-center gap-4">
          {activePoint && (
            <div className="hidden sm:flex items-center gap-3 text-xs text-zinc-400 tabular-nums font-mono">
              <span>{activePoint.label}</span>
              <span aria-hidden="true">·</span>
              <span className="text-coral-400">{activePoint.bundleLoadMs.toFixed(1)} ms parse</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400">{activePoint.treeShakeEfficiency.toFixed(1)}% tree-shake</span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleLive}
            aria-label={isLive ? 'Pause live telemetry polling' : 'Resume live telemetry polling'}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-black px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-coral-600/70 hover:text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLive ? (
              <>
                <Pause className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Pause Stream</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-coral-400" aria-hidden="true" />
                <span>Resume Stream</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8 flex flex-col justify-between gap-4">
          <div className="relative rounded-lg border border-zinc-800 bg-black p-3">
            {points.length === 0 ? (
              <div className="flex h-[236px] items-center justify-center font-mono text-xs text-zinc-500">
                Sampling telemetry...
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${chartDimensions.width} ${chartDimensions.height}`}
                className="h-[236px] w-full overflow-visible"
                role="img"
                aria-label="Line chart of bundle parse latency over time"
              >
                <defs>
                  <linearGradient id="npmOptAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF7864" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#FF7864" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = chartDimensions.padTop + t * innerH;
                  const val = Math.round(maxLoad - t * (maxLoad - minLoad));
                  return (
                    <g key={t}>
                      <line
                        x1={chartDimensions.padX}
                        y1={y}
                        x2={chartDimensions.width - chartDimensions.padX}
                        y2={y}
                        stroke="#27272a"
                        strokeOpacity="0.65"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={chartDimensions.padX - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-zinc-500 font-mono text-[10px] tabular-nums"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {xAxisTicks.map((tick, idx) => (
                  <text
                    key={`${tick.label}-${idx}`}
                    x={tick.x}
                    y={chartDimensions.height - 6}
                    textAnchor={tick.anchor}
                    className="fill-zinc-500 font-mono text-[10px] tabular-nums"
                  >
                    {tick.label}
                  </text>
                ))}

                <path d={areaPath} fill="url(#npmOptAreaGrad)" />
                <path
                  d={loadPath}
                  fill="none"
                  stroke="#FF7864"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {hoveredCoord && (
                  <line
                    x1={hoveredCoord.x}
                    y1={chartDimensions.padTop}
                    x2={hoveredCoord.x}
                    y2={chartDimensions.padTop + innerH}
                    stroke="#52525b"
                    strokeDasharray="2 3"
                  />
                )}

                {coords.map((c, idx) => {
                  const isHovered = hoveredIndex === idx;
                  const hitWidth =
                    coords.length > 1 ? Math.max(16, innerW / (coords.length - 1)) : 40;
                  return (
                    <g key={c.pt.timestamp + idx}>
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={isHovered ? 5 : 2.5}
                        className={
                          isHovered ? 'fill-coral-300 stroke-black stroke-2' : 'fill-coral-400'
                        }
                      />
                      <rect
                        x={c.x - hitWidth / 2}
                        y={chartDimensions.padTop}
                        width={hitWidth}
                        height={innerH}
                        fill="transparent"
                        className="cursor-crosshair"
                        onMouseEnter={() => setHoveredIndex(idx)}
                        onMouseLeave={() => setHoveredIndex(null)}
                      />
                    </g>
                  );
                })}

                {hoveredCoord && (() => {
                  const boxW = 166;
                  const boxH = 54;
                  const clampedX = Math.min(
                    chartDimensions.width - chartDimensions.padX - boxW,
                    Math.max(chartDimensions.padX, hoveredCoord.x - boxW / 2)
                  );
                  const boxY = Math.max(4, hoveredCoord.y - boxH - 12);
                  return (
                    <g pointerEvents="none">
                      <rect
                        x={clampedX}
                        y={boxY}
                        width={boxW}
                        height={boxH}
                        rx={6}
                        fill="#09090b"
                        stroke="#3f3f46"
                      />
                      <text
                        x={clampedX + 10}
                        y={boxY + 17}
                        className="fill-zinc-400 font-mono text-[10px] tabular-nums"
                      >
                        {hoveredCoord.pt.label}
                      </text>
                      <text
                        x={clampedX + 10}
                        y={boxY + 32}
                        className="fill-coral-400 font-mono text-[11px] font-semibold tabular-nums"
                      >
                        {hoveredCoord.pt.bundleLoadMs.toFixed(1)} ms · {hoveredCoord.pt.heapUsedMb.toFixed(1)} MB
                      </text>
                      <text
                        x={clampedX + 10}
                        y={boxY + 46}
                        className="fill-emerald-400 font-mono text-[10px] tabular-nums"
                      >
                        tree-shake {hoveredCoord.pt.treeShakeEfficiency.toFixed(1)}%
                      </text>
                    </g>
                  );
                })()}
              </svg>
            )}
          </div>

          <div className="rounded-lg border border-zinc-800 bg-black p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-zinc-300 font-medium">node_modules Disk Breakdown</span>
              <span className="font-mono tabular-nums text-zinc-400">
                {summary.totalDiskMb.toFixed(1)} MB total
              </span>
            </div>
            <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-sm bg-zinc-900">
              {diskBreakdown.activePct > 0 && (
                <div
                  className="h-full bg-zinc-400 transition-all duration-300"
                  style={{ width: `${diskBreakdown.activePct}%` }}
                  title={`Active: ${diskBreakdown.activeMb} MB`}
                />
              )}
              {diskBreakdown.redundantPct > 0 && (
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${diskBreakdown.redundantPct}%` }}
                  title={`Redundant: ${diskBreakdown.redundantMb} MB`}
                />
              )}
              {diskBreakdown.unusedPct > 0 && (
                <div
                  className="h-full bg-red-500 transition-all duration-300"
                  style={{ width: `${diskBreakdown.unusedPct}%` }}
                  title={`Unused: ${diskBreakdown.unusedMb} MB`}
                />
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 font-mono text-[11px] tabular-nums">
              <span className="text-zinc-300">Active {diskBreakdown.activeMb.toFixed(1)} MB</span>
              <span className="text-emerald-400">Redundant {diskBreakdown.redundantMb.toFixed(1)} MB</span>
              <span className="text-red-400">Unused {diskBreakdown.unusedMb.toFixed(1)} MB</span>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-between gap-4 lg:col-span-4">
          <div className="rounded-lg border border-zinc-800 bg-black p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Bundle Gzip</span>
              <span className="font-mono tabular-nums text-emerald-400">
                -{summary.bundleReductionPercent}% possible
              </span>
            </div>

            <div className="mt-3 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-300">Current</span>
                  <span className="font-mono tabular-nums text-zinc-200">{currentGzip.toFixed(1)} kB</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-sm bg-zinc-900">
                  <div
                    className="h-full bg-zinc-500 transition-all duration-300"
                    style={{ width: currentGzip > 0 ? '100%' : '0%' }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-coral-300">After Cleanup</span>
                  <span className="font-mono tabular-nums text-coral-300">{optimizedGzip.toFixed(1)} kB</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-sm bg-zinc-900">
                  <div
                    className="h-full bg-coral-500 transition-all duration-300"
                    style={{ width: `${Math.max(4, 100 - savingsRatio)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-zinc-800 bg-black p-3.5">
              <div className="text-xs text-zinc-400">Resolve</div>
              <div className="mt-1 font-mono text-lg font-semibold text-zinc-100 tabular-nums">
                {activePoint ? `${activePoint.resolveLatencyMs.toFixed(1)} ms` : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-black p-3.5">
              <div className="text-xs text-zinc-400">Node Heap</div>
              <div className="mt-1 font-mono text-lg font-semibold text-zinc-100 tabular-nums">
                {activePoint ? `${activePoint.heapUsedMb.toFixed(1)} MB` : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-black p-3.5">
              <div className="text-xs text-zinc-400">Cache Hit</div>
              <div className="mt-1 font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                {activePoint ? `${activePoint.cacheHitRate.toFixed(1)}%` : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-black p-3.5">
              <div className="text-xs text-zinc-400">Tree-Shake</div>
              <div className="mt-1 font-mono text-lg font-semibold text-coral-400 tabular-nums">
                {activePoint ? `${activePoint.treeShakeEfficiency.toFixed(1)}%` : '—'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
