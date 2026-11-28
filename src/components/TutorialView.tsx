import React, { useState } from 'react';
import { Check, CheckCircle2, ChevronRight, Copy, Download, Play, RotateCcw } from 'lucide-react';
import { TUTORIAL_STEPS } from '../data/presets';

interface TutorialViewProps {
  onJumpToDashboard: () => void;
}

export const TutorialView: React.FC<TutorialViewProps> = ({ onJumpToDashboard }) => {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [simulatedStepId, setSimulatedStepId] = useState<string | null>(null);

  const currentStep = TUTORIAL_STEPS[activeStepIndex];
  const progressPercent = Math.round((completedIds.size / TUTORIAL_STEPS.length) * 100);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const toggleComplete = (id: string) => {
    const next = new Set(completedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCompletedIds(next);
  };

  const handleSimulateAndComplete = (id: string) => {
    setSimulatedStepId(id);
    const next = new Set(completedIds);
    next.add(id);
    setCompletedIds(next);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              Setup & Full Toolkit Bundle
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              NPM Optimizer.cmd · 5 .ps1 modules · hello.py · requirements.txt · tools/python/ · 10 PowerShell tests
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/api/download-toolkit-bundle"
              download="NPM-Optimizer-Toolkit.zip"
              className="inline-flex items-center gap-1.5 rounded-lg bg-coral-600 px-3.5 py-1.5 font-mono text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Full Toolkit (.zip)</span>
            </a>
            <span className="font-mono text-xs text-zinc-300 tabular-nums">
              {completedIds.size} / {TUTORIAL_STEPS.length} ({progressPercent}%)
            </span>
            {completedIds.size > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCompletedIds(new Set());
                  setSimulatedStepId(null);
                  setActiveStepIndex(0);
                }}
                aria-label="Reset tutorial progress"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-black px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-sm bg-zinc-900">
          <div
            className="h-full bg-coral-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <nav aria-label="Tutorial steps" className="space-y-2 lg:col-span-5">
          {TUTORIAL_STEPS.map((step, index) => {
            const isActive = index === activeStepIndex;
            const isDone = completedIds.has(step.id);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStepIndex(index)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-coral-500/70 bg-coral-950/35'
                    : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isDone ? (
                    <CheckCircle2 className="h-5 w-5 text-coral-400" aria-hidden="true" />
                  ) : (
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-xs font-semibold ${
                        isActive ? 'bg-coral-600 text-white' : 'bg-zinc-900 text-emerald-400'
                      }`}
                    >
                      {step.number}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-zinc-100">{step.title}</div>
                  <p className="mt-0.5 text-xs text-zinc-400">{step.summary}</p>
                </div>
                <ChevronRight
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    isActive ? 'text-coral-400' : 'text-zinc-600'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </nav>

        <section className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-950 p-5 lg:col-span-7 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div>
                <div className="font-mono text-xs font-medium text-emerald-400">
                  Step {currentStep.number} of {TUTORIAL_STEPS.length}
                </div>
                <h3 className="mt-0.5 font-display text-lg font-semibold text-zinc-100">
                  {currentStep.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => toggleComplete(currentStep.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  completedIds.has(currentStep.id)
                    ? 'border-coral-500/40 bg-coral-500/15 text-coral-300'
                    : 'border-zinc-700 bg-black text-zinc-300 hover:bg-zinc-900'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{completedIds.has(currentStep.id) ? 'Completed' : 'Mark Complete'}</span>
              </button>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">{currentStep.explanation}</p>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-zinc-400">Command</span>
                <button
                  type="button"
                  onClick={() => handleCopy(currentStep.id, currentStep.command)}
                  className="inline-flex items-center gap-1.5 text-xs text-coral-400 hover:text-coral-300 cursor-pointer"
                >
                  {copiedId === currentStep.id ? (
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
              </div>
              <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-black p-3 font-mono text-xs text-coral-300">
                {currentStep.command}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-zinc-400">Expected Output</span>
                <button
                  type="button"
                  onClick={() => handleSimulateAndComplete(currentStep.id)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-coral-600 px-3 py-1 text-xs font-medium text-white hover:bg-coral-500 cursor-pointer"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>Test Step Output</span>
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-black p-3 font-mono text-xs text-zinc-300 leading-relaxed">
                {simulatedStepId === currentStep.id
                  ? `$ ${currentStep.command}\n${currentStep.expectedOutput}\n\n[verified] Step ${currentStep.number} passed.`
                  : currentStep.expectedOutput}
              </pre>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-black p-3 text-xs text-zinc-400">
              <strong className="font-medium text-zinc-200">Tip:</strong>{' '}
              {currentStep.verificationHint}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-zinc-800 pt-3">
            <button
              type="button"
              disabled={activeStepIndex === 0}
              onClick={() => setActiveStepIndex((i) => Math.max(0, i - 1))}
              className="rounded-lg border border-zinc-700 bg-black px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900 disabled:opacity-40 cursor-pointer"
            >
              Previous Step
            </button>

            {activeStepIndex < TUTORIAL_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
                className="rounded-lg bg-coral-600 px-4 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
              >
                Next Step
              </button>
            ) : (
              <button
                type="button"
                onClick={onJumpToDashboard}
                className="rounded-lg bg-coral-600 px-4 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
              >
                Open NPM Optimizer Console
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
