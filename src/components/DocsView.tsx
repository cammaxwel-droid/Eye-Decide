import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Search } from 'lucide-react';
import { DOC_ARTICLES } from '../data/presets';

export const DocsView: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeArticleId, setActiveArticleId] = useState<string>(DOC_ARTICLES[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const categories = ['All', 'Setup & CLI', 'Detection Engine', 'Terminal Workflows', 'CI & Automation'];

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DOC_ARTICLES.filter((art) => {
      if (selectedCategory !== 'All' && art.category !== selectedCategory) return false;
      if (!q) return true;
      const inTitle = art.title.toLowerCase().includes(q);
      const inSummary = art.summary.toLowerCase().includes(q);
      const inSections = art.sections.some(
        (s) => s.heading.toLowerCase().includes(q) || s.body.toLowerCase().includes(q)
      );
      return inTitle || inSummary || inSections;
    });
  }, [search, selectedCategory]);

  const activeArticle =
    filteredArticles.find((a) => a.id === activeArticleId) ?? filteredArticles[0] ?? null;

  const copySnippet = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-black p-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-coral-950 text-coral-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search docs..."
              aria-label="Search documentation"
              className="w-full rounded-lg border border-zinc-800 bg-black py-1.5 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-coral-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {filteredArticles.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-10 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-zinc-500" aria-hidden="true" />
          <h3 className="mt-2 font-display text-sm font-semibold text-zinc-100">
            No matching docs
          </h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <nav aria-label="Documentation articles" className="space-y-2 lg:col-span-4">
            {filteredArticles.map((art) => {
              const selected = activeArticle?.id === art.id;
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => setActiveArticleId(art.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-coral-500/70 bg-coral-950/35'
                      : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-[11px] font-mono text-zinc-400">{art.category}</div>
                  <div className="mt-1 text-sm font-semibold text-zinc-100">{art.title}</div>
                </button>
              );
            })}
          </nav>

          {activeArticle && (
            <article className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-950 p-5 lg:col-span-8 space-y-5">
              <div className="border-b border-zinc-800 pb-3">
                <div className="font-mono text-xs text-coral-400">{activeArticle.category}</div>
                <h2 className="mt-1 font-display text-xl font-semibold text-zinc-100">
                  {activeArticle.title}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">{activeArticle.summary}</p>
              </div>

              <div className="space-y-4">
                {activeArticle.sections.map((sec, idx) => {
                  const snippetKey = `${activeArticle.id}-${idx}`;
                  return (
                    <section key={sec.heading} className="space-y-2">
                      <h3 className="font-display text-sm font-semibold text-zinc-100">
                        {sec.heading}
                      </h3>
                      <p className="text-xs text-zinc-300 leading-relaxed">{sec.body}</p>
                      {sec.code && (
                        <div className="rounded-lg border border-zinc-800 bg-black p-3">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-mono text-[11px] text-zinc-500">
                              {sec.codeLang ?? 'bash'}
                            </span>
                            <button
                              type="button"
                              onClick={() => copySnippet(snippetKey, sec.code!)}
                              className="inline-flex items-center gap-1 text-xs text-coral-400 hover:text-coral-300 cursor-pointer"
                            >
                              {copiedKey === snippetKey ? (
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
                          <pre className="overflow-x-auto font-mono text-xs text-coral-300 leading-relaxed">
                            {sec.code}
                          </pre>
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
};
