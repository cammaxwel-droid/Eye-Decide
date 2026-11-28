import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Play, Trash2 } from 'lucide-react';
import type { LastResultEntry, SavedTaskEntry, SavedTaskKind } from '../types/optimizer';
import { formatSavedTaskCommandPreview, parseToolkitArguments } from '../utils/surekitEngine';

interface SavedTasksViewProps {
  projectName: string;
  rawPackageJson: string;
  availableScripts: string[];
  savedTasks: SavedTaskEntry[];
  onSaveTask: (task: SavedTaskEntry) => void;
  onDeleteTask: (id: string) => void;
  onRecordResult: (entry: LastResultEntry) => void;
}

export const SavedTasksView: React.FC<SavedTasksViewProps> = ({
  projectName,
  rawPackageJson,
  availableScripts,
  savedTasks,
  onSaveTask,
  onDeleteTask,
  onRecordResult,
}) => {
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<SavedTaskKind>('npm');
  const [target, setTarget] = useState(availableScripts[0] ?? 'lint');
  const [packageName, setPackageName] = useState('cowsay');
  const [version, setVersion] = useState('1.6.0');
  const [argString, setArgString] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [replayCandidate, setReplayCandidate] = useState<SavedTaskEntry | null>(null);
  const [yesInput, setYesInput] = useState('');
  const [yesError, setYesError] = useState<string | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);
  const [lastTaskOutput, setLastTaskOutput] = useState<LastResultEntry | null>(null);

  useEffect(() => {
    if (kind === 'npm' && availableScripts.length > 0 && !availableScripts.includes(target)) {
      setTarget(availableScripts[0]);
    } else if (kind === 'python' && (!target || availableScripts.includes(target))) {
      setTarget('hello.py');
    }
  }, [availableScripts, kind, target]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!label.trim()) {
      setFormError('Enter a unique task label.');
      return;
    }
    if (savedTasks.some((t) => t.name.toLowerCase() === label.trim().toLowerCase())) {
      setFormError('A saved task with that label already exists.');
      return;
    }

    let parsedArgs: string[] = [];
    try {
      parsedArgs = parseToolkitArguments(argString);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid arguments.');
      return;
    }

    const cleanTarget = target.trim() || (kind === 'python' ? 'hello.py' : 'lint');

    onSaveTask({
      id: `${Date.now()}`,
      name: label.trim(),
      project: projectName,
      kind,
      target: cleanTarget,
      packageName: kind === 'npx' ? packageName.trim() : undefined,
      version: kind === 'npx' ? version.trim() : undefined,
      arguments: parsedArgs,
    });

    setLabel('');
    setArgString('');
  };

  const handleConfirmReplay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replayCandidate) return;
    if (yesInput.trim() !== 'YES') {
      setYesError('Only exact uppercase YES runs a saved task.');
      return;
    }
    const targetTask = replayCandidate;
    setIsReplaying(true);
    setYesError(null);

    const handler =
      targetTask.kind === 'npm'
        ? 'runscript'
        : targetTask.kind === 'python'
        ? 'pythonscript'
        : 'npx';
    const joinedArgs = targetTask.arguments
      .map((a) => (a.includes(' ') || a === '' ? `"${a}"` : a))
      .join(' ');
    const inputs: Record<string, string> =
      targetTask.kind === 'npm'
        ? { 'Script name': targetTask.target }
        : targetTask.kind === 'python'
        ? { 'Script filename': targetTask.target, Arguments: joinedArgs }
        : {
            'Package name': targetTask.packageName || targetTask.target,
            Arguments: joinedArgs,
          };

    try {
      const res = await fetch('/api/surekit/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handler,
          inputs,
          rawPackageJson,
          projectName: targetTask.project,
        }),
      });
      const data = (await res.json()) as {
        status: LastResultEntry['status'];
        code: number | null;
        output: string;
        folder: string;
        time: string;
      };
      const entry: LastResultEntry = {
        id: `${Date.now()}`,
        title: `Task · ${targetTask.name}`,
        status: data.status,
        code: data.code,
        output: data.output,
        folder: data.folder,
        time: data.time,
      };
      setLastTaskOutput(entry);
      onRecordResult(entry);
    } catch {
      const entry: LastResultEntry = {
        id: `${Date.now()}`,
        title: `Task · ${targetTask.name}`,
        status: 'Error',
        code: 1,
        output: 'Failed to reach local NPM Optimizer server for task replay.',
        folder: targetTask.project,
        time: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      setLastTaskOutput(entry);
      onRecordResult(entry);
    } finally {
      setIsReplaying(false);
      setReplayCandidate(null);
      setYesInput('');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* T > 1: Save New Task */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <BookmarkPlus className="h-4 w-4 text-coral-400" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-100">
              Save Task Shortcut (T &gt; 1)
            </h2>
            <p className="text-xs text-zinc-400">
              Replay previews command and asks for YES.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateTask} className="space-y-3">
          <div>
            <label htmlFor="task-kind" className="block text-xs text-zinc-400 mb-1">
              Task Type
            </label>
            <select
              id="task-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as SavedTaskKind)}
              className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
            >
              <option value="npm">npm project script</option>
              <option value="python">Python project script</option>
              <option value="npx">Pinned NPX tool</option>
            </select>
          </div>

          {kind === 'npx' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="task-pkg" className="block text-xs text-zinc-400 mb-1">
                  Package Name
                </label>
                <input
                  id="task-pkg"
                  type="text"
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="task-ver" className="block text-xs text-zinc-400 mb-1">
                  Pinned Version
                </label>
                <input
                  id="task-ver"
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="task-target" className="block text-xs text-zinc-400 mb-1">
              {kind === 'npm'
                ? 'Script Name'
                : kind === 'python'
                ? 'Python Filename (.py)'
                : 'Executable Name'}
            </label>
            <input
              id="task-target"
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={kind === 'python' ? 'hello.py' : 'lint'}
              className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
            />
            {kind === 'npm' && availableScripts.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {availableScripts.map((script) => (
                  <button
                    key={script}
                    type="button"
                    onClick={() => {
                      setTarget(script);
                      if (!label.trim()) setLabel(`Run ${script}`);
                    }}
                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                      target === script
                        ? 'border-coral-500/70 bg-coral-950/60 text-coral-300'
                        : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {script}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="task-args" className="block text-xs text-zinc-400 mb-1">
              Arguments
            </label>
            <input
              id="task-args"
              type="text"
              value={argString}
              onChange={(e) => setArgString(e.target.value)}
              placeholder='--output "my folder"'
              className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="task-label" className="block text-xs text-zinc-400 mb-1">
              Task Label
            </label>
            <input
              id="task-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Typecheck workspace"
              className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-400">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-coral-600 px-4 py-2 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
          >
            Save Shortcut
          </button>
        </form>
      </section>

      {/* T > 2 & 3: Saved Tasks List */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-7 space-y-4">
        <div className="border-b border-zinc-800 pb-3">
          <h2 className="font-display text-base font-semibold text-zinc-100">
            Saved Task Shortcuts ({savedTasks.length})
          </h2>
          <p className="text-xs text-zinc-400">
            Preview command before running in saved project folder.
          </p>
        </div>

        {savedTasks.length === 0 ? (
          <div className="rounded-lg border border-zinc-800 bg-black p-6 text-center text-xs text-zinc-500">
            No saved tasks yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-black">
            {savedTasks.map((task) => (
              <div key={task.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-100">{task.name}</span>
                    <span className="font-mono text-[11px] text-emerald-400">{task.kind}</span>
                    <span className="text-zinc-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-xs text-zinc-400 truncate">{task.project}</span>
                  </div>
                  <pre className="mt-1.5 font-mono text-[11px] text-coral-300 truncate">
                    {formatSavedTaskCommandPreview(task)}
                  </pre>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setReplayCandidate(task);
                      setYesInput('');
                      setYesError(null);
                    }}
                    aria-label={`Replay ${task.name}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-coral-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-coral-500 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Review & Run</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Delete saved task ${task.name}`}
                    className="rounded-lg border border-zinc-700 bg-zinc-950 p-1.5 text-zinc-400 hover:border-red-500/40 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {replayCandidate && (
          <form
            onSubmit={handleConfirmReplay}
            className="rounded-xl border border-emerald-500/50 bg-black p-4 space-y-3"
          >
            <div className="font-mono text-xs font-semibold text-emerald-400">
              CONFIRM REPLAY | {replayCandidate.name}
            </div>
            <pre className="whitespace-pre-wrap break-words font-mono text-xs text-coral-300">
              {formatSavedTaskCommandPreview(replayCandidate)}
            </pre>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={yesInput}
                onChange={(e) => {
                  setYesInput(e.target.value);
                  setYesError(null);
                }}
                placeholder="Type YES to run"
                aria-label="Type YES to confirm replay"
                className="flex-1 min-w-[160px] rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isReplaying}
                className="rounded-lg bg-coral-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-coral-500 disabled:opacity-50 cursor-pointer"
              >
                {isReplaying ? 'Executing...' : 'Execute'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onRecordResult({
                    id: `${Date.now()}`,
                    title: replayCandidate.name,
                    status: 'Cancelled',
                    code: null,
                    output: 'Cancelled. Saved task did not run.',
                    folder: replayCandidate.project,
                    time: new Date().toISOString().replace('T', ' ').slice(0, 19),
                  });
                  setReplayCandidate(null);
                }}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            {yesError && <p className="text-xs text-red-400">{yesError}</p>}
          </form>
        )}

        {lastTaskOutput && (
          <div className="rounded-xl border border-zinc-800 bg-black p-4 space-y-2">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-coral-400">
                {lastTaskOutput.title} · [{lastTaskOutput.status}]
              </span>
              <span className="text-zinc-500 tabular-nums">{lastTaskOutput.time}</span>
            </div>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-zinc-200">
              {lastTaskOutput.output}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
};
