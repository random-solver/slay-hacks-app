import type { ReactNode } from 'react';
import type { AuditedClaim, ClaimVerdict } from '../types/audit';

interface AnnotatedManuscriptProps {
  documentText: string;
  claims: AuditedClaim[];
  selectedClaimId: string | null;
  activeFilter: ClaimVerdict | 'ALL';
  editMode: boolean;
  onToggleEditMode: (edit: boolean) => void;
  onDocumentChange: (text: string) => void;
  onSelectClaim: (claimId: string) => void;
}

const VERDICT_HIGHLIGHT: Record<ClaimVerdict, string> = {
  SUPPORTED: 'bg-emerald-500/15 border-b-2 border-emerald-400/70 hover:bg-emerald-500/25 text-emerald-100',
  PARTIAL: 'bg-sky-500/15 border-b-2 border-sky-400/70 hover:bg-sky-500/25 text-sky-100',
  UNSUPPORTED: 'bg-amber-500/15 border-b-2 border-amber-400/80 hover:bg-amber-500/25 text-amber-100',
  CONTRADICTED: 'bg-rose-500/20 border-b-2 border-rose-400 hover:bg-rose-500/30 text-rose-100',
};

export function AnnotatedManuscript({
  documentText,
  claims,
  selectedClaimId,
  activeFilter,
  editMode,
  onToggleEditMode,
  onDocumentChange,
  onSelectClaim,
}: AnnotatedManuscriptProps) {
  const renderAnnotated = () => {
    if (!documentText.trim()) {
      return (
        <p className="text-sm italic text-slate-400">
          Paste or write a draft manuscript to run claim verification and responsible AI auditing.
        </p>
      );
    }

    const sorted = [...claims].sort((a, b) => a.start - b.start);
    const fragments: ReactNode[] = [];
    let cursor = 0;

    for (const claim of sorted) {
      if (claim.start > cursor) {
        fragments.push(
          <span key={`gap-${cursor}`} className="text-slate-300">
            {documentText.slice(cursor, claim.start)}
          </span>
        );
      }

      const slice = documentText.slice(claim.start, claim.end);
      const matchesFilter = activeFilter === 'ALL' || claim.verdict === activeFilter;

      if (!claim.isCheckworthy || !matchesFilter) {
        fragments.push(
          <span key={claim.id} className="text-slate-400">
            {slice}
          </span>
        );
      } else {
        const isSelected = claim.id === selectedClaimId;
        fragments.push(
          <button
            key={claim.id}
            type="button"
            onClick={() => onSelectClaim(claim.id)}
            data-testid={`annotated-${claim.id}`}
            className={`inline cursor-pointer rounded px-1 py-0.5 text-left transition ${
              VERDICT_HIGHLIGHT[claim.verdict]
            } ${isSelected ? 'ring-2 ring-indigo-400 ring-offset-1 ring-offset-slate-900' : ''}`}
          >
            {slice}
            <span className="ml-1.5 inline-block rounded bg-slate-950/75 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-slate-200">
              #{claim.index} {claim.verdict}
            </span>
          </button>
        );
      }

      cursor = Math.max(cursor, claim.end);
    }

    if (cursor < documentText.length) {
      fragments.push(
        <span key={`tail-${cursor}`} className="text-slate-300">
          {documentText.slice(cursor)}
        </span>
      );
    }

    return <div className="whitespace-pre-wrap text-[15px] leading-7">{fragments}</div>;
  };

  return (
    <section className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 shadow-lg shadow-slate-950/40">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-white">Manuscript Workspace</h2>
          <p className="text-xs text-slate-400">
            Click any highlighted claim to inspect source evidence, numeric diffs, and suggested rewrites.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onToggleEditMode(false)}
            className={`rounded-md px-3 py-1 font-medium transition ${
              !editMode ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Annotated Audit
          </button>
          <button
            type="button"
            onClick={() => onToggleEditMode(true)}
            className={`rounded-md px-3 py-1 font-medium transition ${
              editMode ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Edit Draft
          </button>
        </div>
      </div>

      <div className="p-5">
        {editMode ? (
          <textarea
            aria-label="Draft manuscript text"
            value={documentText}
            onChange={(e) => onDocumentChange(e.target.value)}
            rows={10}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm leading-6 text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            placeholder="Paste an AI-generated summary, literature review, or policy brief with [1] or (Author, 2024) citations..."
          />
        ) : (
          renderAnnotated()
        )}
      </div>
    </section>
  );
}
