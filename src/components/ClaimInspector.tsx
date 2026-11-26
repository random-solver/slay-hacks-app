import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  HelpCircle,
  Link2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { AICritiqueConfig, AICritiqueResult, AuditedClaim, ClaimVerdict } from '../types/audit';
import { runClaimAICritique } from '../engine/aiProvider';

interface ClaimInspectorProps {
  claim: AuditedClaim | null;
  aiConfig: AICritiqueConfig;
  onApplyRewrite: (claimId: string, rewrittenSentence: string) => void;
}

const VERDICT_BADGE: Record<ClaimVerdict, { style: string; icon: typeof CheckCircle2 }> = {
  SUPPORTED: {
    style: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    icon: CheckCircle2,
  },
  PARTIAL: {
    style: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    icon: HelpCircle,
  },
  UNSUPPORTED: {
    style: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    icon: FileWarning,
  },
  CONTRADICTED: {
    style: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    icon: AlertTriangle,
  },
};

export function ClaimInspector({ claim, aiConfig, onApplyRewrite }: ClaimInspectorProps) {
  const [critiqueState, setCritiqueState] = useState<{
    claimId: string;
    loading: boolean;
    error: string | null;
    result: AICritiqueResult | null;
  }>({ claimId: '', loading: false, error: null, result: null });

  if (!claim) {
    return (
      <aside className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-sm text-slate-400">
        Select a claim from the annotated manuscript to inspect evidence matches, numeric comparisons, and remediation suggestions.
      </aside>
    );
  }

  const badge = VERDICT_BADGE[claim.verdict];
  const BadgeIcon = badge.icon;
  const activeResult = critiqueState.claimId === claim.id ? critiqueState.result : null;
  const activeError = critiqueState.claimId === claim.id ? critiqueState.error : null;
  const isLoading = critiqueState.claimId === claim.id && critiqueState.loading;

  const handleRunCritique = async () => {
    setCritiqueState({ claimId: claim.id, loading: true, error: null, result: null });
    try {
      const res = await runClaimAICritique(claim, aiConfig);
      setCritiqueState({ claimId: claim.id, loading: false, error: null, result: res });
    } catch (err) {
      setCritiqueState({
        claimId: claim.id,
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to execute AI critique.',
        result: null,
      });
    }
  };

  return (
    <aside
      aria-label="Claim Evidence Inspector"
      className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg shadow-slate-950/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Claim #{claim.index} • {claim.kind}
          </span>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badge.style}`}>
          <BadgeIcon className="h-3.5 w-3.5" />
          {claim.verdict} ({Math.round(claim.confidence * 100)}%)
        </span>
      </div>

      <blockquote className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-sm leading-6 text-slate-100">
        {claim.text}
      </blockquote>

      <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Audit Rationale</h3>
        <p className="mt-1 text-sm text-slate-200">{claim.rationale}</p>
      </div>

      {/* Citations */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Inline Citations</h3>
        {claim.citations.length === 0 ? (
          <p className="text-xs text-amber-300/90">No inline citation found in this sentence.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {claim.citations.map((cit) => (
              <span
                key={`${cit.format}-${cit.key}`}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${
                  cit.resolvedSourceId
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                }`}
              >
                <Link2 className="h-3 w-3" />
                {cit.raw} ({cit.resolvedSourceId ? 'Linked' : 'Dangling'})
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Best Evidence */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Closest Source Evidence</h3>
        {claim.bestEvidence ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
              <span className="font-semibold text-indigo-300">
                {claim.bestEvidence.sourceKey} — {claim.bestEvidence.sourceTitle}
              </span>
              <span className="tabular-nums">
                Score {Math.round(claim.bestEvidence.combinedScore * 100)}% (Cosine {claim.bestEvidence.cosineScore}, BM25 {claim.bestEvidence.bm25Score})
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-200">"{claim.bestEvidence.sentence}"</p>
          </div>
        ) : (
          <p className="text-xs text-slate-400">No overlapping passage found in loaded sources.</p>
        )}
      </div>

      {/* Numeric Comparisons */}
      {claim.numericComparisons.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Quantitative Cross-Check</h3>
          <ul className="space-y-1.5">
            {claim.numericComparisons.map((nc, idx) => (
              <li
                key={`${nc.claimValue.raw}-${idx}`}
                className={`rounded-lg border px-3 py-2 text-xs ${
                  nc.status === 'MATCH'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    : nc.status === 'MISMATCH'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                }`}
              >
                <span className="font-semibold">{nc.status}:</span> {nc.note}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Responsible AI Flags */}
      {claim.flags.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Responsible AI & Framing Flags</h3>
          <ul className="space-y-2">
            {claim.flags.map((flag, i) => (
              <li
                key={`${flag.type}-${i}`}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-100"
              >
                <div className="font-semibold">
                  [{flag.severity}] {flag.type.replace(/_/g, ' ')} — "{flag.phrase}"
                </div>
                <p className="mt-0.5 text-amber-200/85">{flag.explanation}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Calibrated Rewrite */}
      {claim.suggestedRewrite && claim.suggestedRewrite !== claim.text && (
        <div className="rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
              <Wand2 className="h-3.5 w-3.5" />
              Calibrated Rewrite Suggestion
            </h3>
            <button
              type="button"
              onClick={() => onApplyRewrite(claim.id, claim.suggestedRewrite!)}
              className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-indigo-500"
            >
              Apply Rewrite
            </button>
          </div>
          <p className="mt-2 text-sm text-indigo-100">{claim.suggestedRewrite}</p>
        </div>
      )}

      {/* AI Second-Opinion Critique */}
      <div className="border-t border-slate-800 pt-3">
        <button
          type="button"
          onClick={handleRunCritique}
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-600/20 px-4 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-600/35 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {isLoading ? 'Running AI Second-Opinion...' : 'Run AI Second-Opinion Critique'}
        </button>

        {activeError && (
          <p className="mt-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-200">
            {activeError}
          </p>
        )}

        {activeResult && (
          <div className="mt-3 space-y-2 rounded-xl border border-slate-700 bg-slate-950 p-3.5 text-xs">
            <div className="font-semibold text-indigo-300">{activeResult.providerLabel}</div>
            <p className="text-slate-200">{activeResult.summary}</p>
            <div className="rounded bg-slate-900 p-2 text-slate-300">
              <span className="font-semibold text-slate-100">Suggested Edit: </span>
              {activeResult.suggestedEdit}
            </div>
            <p className="text-[11px] text-slate-400">{activeResult.caveat}</p>
          </div>
        )}
      </div>
    </aside>
  );
}
