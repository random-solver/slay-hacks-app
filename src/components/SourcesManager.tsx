import { useState, type FormEvent } from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import type { SourceDocument } from '../types/audit';

interface SourcesManagerProps {
  sources: SourceDocument[];
  danglingCitations: string[];
  onAddSource: (source: SourceDocument) => void;
  onRemoveSource: (id: string) => void;
}

export function SourcesManager({
  sources,
  danglingCitations,
  onAddSource,
  onRemoveSource,
}: SourcesManagerProps) {
  const [citationKey, setCitationKey] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [excerpt, setExcerpt] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!citationKey.trim() || !title.trim() || !excerpt.trim()) return;
    onAddSource({
      id: `src-custom-${Date.now()}`,
      citationKey: citationKey.trim(),
      title: title.trim(),
      url: url.trim() || undefined,
      excerpt: excerpt.trim(),
    });
    setCitationKey('');
    setTitle('');
    setUrl('');
    setExcerpt('');
  };

  return (
    <section
      aria-label="Primary Sources"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg shadow-slate-950/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">Evidence Sources ({sources.length})</h2>
        </div>
        {danglingCitations.length > 0 && (
          <span className="rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-rose-300">
            Missing references: {danglingCitations.join(', ')}
          </span>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {sources.map((src) => (
          <div key={src.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-xs font-bold text-indigo-300">
                    {src.citationKey}
                  </span>
                  <span className="text-sm font-semibold text-slate-100">{src.title}</span>
                </div>
                {src.url && (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 inline-block text-xs text-sky-400 hover:underline"
                  >
                    {src.url}
                  </a>
                )}
              </div>
              <button
                type="button"
                aria-label={`Remove source ${src.citationKey}`}
                onClick={() => onRemoveSource(src.id)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-300">{src.excerpt}</p>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3 border-t border-slate-800 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Add Primary Source Excerpt</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input
            type="text"
            aria-label="Citation key"
            placeholder="Key e.g. [4] or (Lee, 2025)"
            value={citationKey}
            onChange={(e) => setCitationKey(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            required
          />
          <input
            type="text"
            aria-label="Source title"
            placeholder="Source title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-2"
            required
          />
        </div>
        <input
          type="url"
          aria-label="Source URL"
          placeholder="Optional source URL (https://...)"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <textarea
          aria-label="Source excerpt"
          placeholder="Paste exact primary source excerpt to verify claims against..."
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          required
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Source & Re-Audit
        </button>
      </form>
    </section>
  );
}
