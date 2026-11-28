import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Check, Download, FolderCheck, Layers, Trash2 } from 'lucide-react';
import type {
  FlattenedFolder,
  IconAccent,
  IconBaseShape,
  IconConfig,
  IconMotif,
  IconRingStyle,
} from '../types/eyedecide';
import { getIconSlug } from '../utils/treeEngine';
import { downloadSingleIcon } from '../utils/treeExport';
import { FolderIconPreview } from './GoatEyeMark';

interface IconStudioViewProps {
  folders: FlattenedFolder[];
  selectedFolderId: string;
  selectedFolderName: string;
  initialIcon: IconConfig;
  savedPresets: IconConfig[];
  onSelectFolder: (id: string) => void;
  onApplyToSelectedFolder: (icon: IconConfig) => void;
  onApplyToAllRoots: (icon: IconConfig) => void;
  onSavePreset: (icon: IconConfig) => void;
  onDeletePreset: (id: string) => void;
}

const SHAPES: { id: IconBaseShape; label: string }[] = [
  { id: 'goat-emblem', label: 'Goat Eye Emblem' },
  { id: 'rounded-folder', label: 'Rounded Folder' },
  { id: 'folder', label: 'Classic Folder' },
  { id: 'minimal-tab', label: 'Minimal Tab' },
];

const MOTIFS: { id: IconMotif; label: string }[] = [
  { id: 'goat-eye', label: 'Goat Eye' },
  { id: 'spark', label: 'AI Spark' },
  { id: 'film', label: 'Video Lab' },
  { id: 'gamepad', label: 'Pokies / Games' },
  { id: 'vault', label: 'Vault' },
  { id: 'code', label: 'Vibe Code' },
  { id: 'music', label: 'Audio' },
  { id: 'archive', label: 'Archive' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'star', label: 'Star' },
  { id: 'none', label: 'Clean (None)' },
];

const ACCENTS: { id: IconAccent; label: string; swatch: string }[] = [
  { id: 'coral', label: 'Coral', swatch: 'bg-coral-400' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-emerald-400' },
  { id: 'crimson', label: 'Crimson', swatch: 'bg-red-400' },
  { id: 'white', label: 'White', swatch: 'bg-zinc-100' },
  { id: 'smoke', label: 'Smoke', swatch: 'bg-zinc-500' },
];

const RING_STYLES: { id: IconRingStyle; label: string }[] = [
  { id: 'layered', label: 'Layered Dual Ring' },
  { id: 'thin', label: 'Minimal Thin' },
  { id: 'glow', label: 'Soft Inner Tint' },
];

const GOAT_EYE_LOOKS: {
  id: string;
  label: string;
  subtitle: string;
  config: Pick<IconConfig, 'accent' | 'opacity' | 'ringStyle'>;
}[] = [
  {
    id: 'coral-layered',
    label: 'Coral Layered',
    subtitle: '65% · Dual Ring',
    config: { accent: 'coral', opacity: 0.65, ringStyle: 'layered' },
  },
  {
    id: 'emerald-ring',
    label: 'Emerald Optic',
    subtitle: '58% · Inner Tint',
    config: { accent: 'emerald', opacity: 0.58, ringStyle: 'glow' },
  },
  {
    id: 'crimson-slit',
    label: 'Crimson Slit',
    subtitle: '72% · Dual Ring',
    config: { accent: 'crimson', opacity: 0.72, ringStyle: 'layered' },
  },
  {
    id: 'ghost-white',
    label: 'Ghost Glass',
    subtitle: '42% · Minimal Thin',
    config: { accent: 'white', opacity: 0.42, ringStyle: 'thin' },
  },
];

export const IconStudioView: React.FC<IconStudioViewProps> = ({
  folders,
  selectedFolderId,
  selectedFolderName,
  initialIcon,
  savedPresets,
  onSelectFolder,
  onApplyToSelectedFolder,
  onApplyToAllRoots,
  onSavePreset,
  onDeletePreset,
}) => {
  const [draft, setDraft] = useState<IconConfig>(initialIcon);
  const [previewLabel, setPreviewLabel] = useState(selectedFolderName || '01_AI_Art_Studio');
  const [presetLabel, setPresetLabel] = useState('');
  const [appliedToast, setAppliedToast] = useState<'folder' | 'roots' | null>(null);
  const [downloading, setDownloading] = useState<'ico' | 'png' | null>(null);

  useEffect(() => {
    setDraft(initialIcon);
    setPreviewLabel(selectedFolderName || '01_AI_Art_Studio');
  }, [selectedFolderId, selectedFolderName]);

  const handleDownload = async (format: 'ico' | 'png') => {
    setDownloading(format);
    try {
      await downloadSingleIcon(draft, format);
    } finally {
      setDownloading(null);
    }
  };

  const handleApply = () => {
    onApplyToSelectedFolder(draft);
    setAppliedToast('folder');
    setTimeout(() => setAppliedToast(null), 1800);
  };

  const handleApplyAllRoots = () => {
    onApplyToAllRoots(draft);
    setAppliedToast('roots');
    setTimeout(() => setAppliedToast(null), 1800);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const label = presetLabel.trim() || `${draft.motif} (${draft.accent})`;
    onSavePreset({
      ...draft,
      id: `custom-${Date.now()}`,
      label,
    });
    setPresetLabel('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Live Windows Explorer & Pure Black Previews */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="border-b border-zinc-800 pb-3">
              <h2 className="font-display text-lg font-semibold text-zinc-100">
                Custom .ico Preview
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                256×256 transparent Windows icon rendered from layered geometry.
              </p>
            </div>

            {/* Large Hero Stage */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-800 bg-black py-10 px-6">
              <FolderIconPreview config={draft} size={148} />
              <div className="mt-4 font-mono text-xs text-zinc-400">{getIconSlug(draft)}</div>
            </div>

            {/* Simulated Windows 11 Dark Explorer Row */}
            <div className="rounded-xl border border-zinc-800 bg-black p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  WINDOWS EXPLORER PREVIEW
                </span>
                <input
                  type="text"
                  value={previewLabel}
                  onChange={(e) => setPreviewLabel(e.target.value)}
                  aria-label="Preview folder name"
                  className="w-40 rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-200 focus:border-coral-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <div className="flex flex-col items-center gap-1.5 rounded-lg border border-zinc-800/80 bg-zinc-950/90 px-4 py-3">
                  <FolderIconPreview config={draft} size={56} />
                  <span className="max-w-[110px] truncate text-xs text-zinc-200">
                    {previewLabel || 'My Folder'}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1.5 rounded-lg border border-zinc-900 bg-zinc-950/50 px-4 py-3">
                  <FolderIconPreview config={draft} size={28} />
                  <span className="font-mono text-[10px] text-zinc-500">List / Details</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-zinc-800 pt-4">
            {folders.length > 0 && (
              <div>
                <label
                  htmlFor="studio-target-folder"
                  className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1"
                >
                  Target Folder in Tree
                </label>
                <select
                  id="studio-target-folder"
                  value={selectedFolderId}
                  onChange={(e) => onSelectFolder(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-100 focus:border-coral-500 focus:outline-none cursor-pointer"
                >
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} · {f.relativePath}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={handleApply}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-coral-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-coral-500 cursor-pointer"
            >
              {appliedToast === 'folder' ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Applied to {selectedFolderName}</span>
                </>
              ) : (
                <>
                  <FolderCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Apply to &ldquo;{selectedFolderName}&rdquo;</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleApplyAllRoots}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-black px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-coral-500/60 hover:text-coral-300 cursor-pointer"
            >
              {appliedToast === 'roots' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-300">Applied to All Root Folders</span>
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5 text-coral-400" aria-hidden="true" />
                  <span>Apply to All Root Folders</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleDownload('ico')}
                disabled={downloading !== null}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-black px-3 py-2 font-mono text-xs text-emerald-400 hover:border-emerald-500/60 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{downloading === 'ico' ? 'Encoding...' : 'Download .ico'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload('png')}
                disabled={downloading !== null}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-black px-3 py-2 font-mono text-xs text-zinc-300 hover:border-zinc-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{downloading === 'png' ? 'Exporting...' : 'Download .png'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right: Controls & Layer Config */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 lg:col-span-7 space-y-5">
          <div className="border-b border-zinc-800 pb-3">
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              Layer Designer
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Tune silhouette, semi-opaque layer depth, goat&rsquo;s eye or folder glyph, and accent tone.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-zinc-300 mb-2">Base Silhouette</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, shape: s.id }))}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      draft.shape === s.id
                        ? 'border-coral-500/70 bg-coral-950/60 text-coral-300'
                        : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-zinc-300 mb-2">Accent Color</div>
              <div className="flex flex-wrap gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, accent: a.id }))}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      draft.accent === a.id
                        ? 'border-coral-500/70 bg-coral-950/60 text-zinc-100'
                        : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${a.swatch}`} aria-hidden="true" />
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {draft.shape === 'goat-emblem' ? (
              <div>
                <div className="text-xs font-medium text-zinc-300 mb-2">
                  Goat&rsquo;s Eye Quick Looks
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {GOAT_EYE_LOOKS.map((look) => {
                    const isActive =
                      draft.accent === look.config.accent &&
                      draft.ringStyle === look.config.ringStyle &&
                      Math.abs(draft.opacity - look.config.opacity) < 0.04;
                    const previewCfg: IconConfig = {
                      ...draft,
                      shape: 'goat-emblem',
                      motif: 'goat-eye',
                      ...look.config,
                    };
                    return (
                      <button
                        key={look.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            shape: 'goat-emblem',
                            motif: 'goat-eye',
                            ...look.config,
                          }))
                        }
                        className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                            : 'border-zinc-800 bg-black text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                        }`}
                      >
                        <FolderIconPreview config={previewCfg} size={28} className="shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{look.label}</div>
                          <div className="font-mono text-[10px] text-zinc-500 truncate">
                            {look.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs font-medium text-zinc-300 mb-2">Center Glyph</div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {MOTIFS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, motif: m.id }))}
                      className={`rounded-lg border px-2.5 py-2 font-mono text-xs transition-colors cursor-pointer ${
                        draft.motif === m.id
                          ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                          : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-zinc-800 bg-black p-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="opacity-slider" className="text-zinc-300 font-medium">
                    Semi-Opaque Layer Depth
                  </label>
                  <span className="font-mono text-emerald-400 tabular-nums">
                    {Math.round(draft.opacity * 100)}%
                  </span>
                </div>
                <input
                  id="opacity-slider"
                  type="range"
                  min={25}
                  max={90}
                  step={1}
                  value={Math.round(draft.opacity * 100)}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, opacity: Number(e.target.value) / 100 }))
                  }
                  className="w-full accent-coral-500 cursor-pointer"
                />
              </div>

              <div className="rounded-lg border border-zinc-800 bg-black p-4">
                <div className="text-xs font-medium text-zinc-300 mb-2">Ring Treatment</div>
                <div className="flex flex-wrap gap-1.5">
                  {RING_STYLES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, ringStyle: r.id }))}
                      className={`rounded-md border px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                        draft.ringStyle === r.id
                          ? 'border-coral-500/70 bg-coral-950/60 text-coral-300'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSave}
              className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-4"
            >
              <input
                type="text"
                value={presetLabel}
                onChange={(e) => setPresetLabel(e.target.value)}
                placeholder="Save preset name (e.g. Midnight Goat)"
                aria-label="Icon preset name"
                className="flex-1 min-w-[200px] rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-coral-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-black px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-coral-600/70 hover:text-coral-300 cursor-pointer"
              >
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Preset</span>
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Saved Presets Shelf */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
          <h3 className="font-display text-base font-semibold text-zinc-100">
            Saved Icon Presets ({savedPresets.length})
          </h3>
          <span className="font-mono text-xs text-zinc-500">Click any preset to load into studio</span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {savedPresets.map((preset) => (
            <div
              key={preset.id}
              className="group flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-black p-3 transition-colors hover:border-coral-500/50"
            >
              <button
                type="button"
                onClick={() => setDraft(preset)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
              >
                <FolderIconPreview config={preset} size={40} className="shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-100 truncate">{preset.label}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                    {preset.accent} · {Math.round(preset.opacity * 100)}%
                  </div>
                </div>
              </button>
              {preset.id.startsWith('custom-') && (
                <button
                  type="button"
                  onClick={() => onDeletePreset(preset.id)}
                  aria-label={`Delete preset ${preset.label}`}
                  className="rounded p-1 text-zinc-600 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
