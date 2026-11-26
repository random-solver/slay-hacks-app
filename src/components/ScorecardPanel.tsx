import { AlertTriangle, CheckCircle2, FileWarning, HelpCircle, ShieldCheck } from 'lucide-react';
import type { AuditMetrics, ClaimVerdict } from '../types/audit';

interface ScorecardPanelProps {
  metrics: AuditMetrics;
  activeFilter: ClaimVerdict | 'ALL';
  onFilterChange: (filter: ClaimVerdict | 'ALL') => void;
}

const GRADE_STYLE: Record<AuditMetrics['grade'], string> = {
  A: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  B: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  C: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  D: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
  F: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
};

function MetricBar({ label, value, hint }: { label: string; value: number; hint: string }) {
  const barColor =
    value >= 80
      ? 'bg-emerald-500'
      : value >= 60
        ? 'bg-amber-500'
        : 'bg-rose-500';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300" title={hint}>
          {label}
        </span>
        <span className="font-semibold tabular-nums text-slate-100">{value}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

export function ScorecardPanel({ metrics, activeFilter, onFilterChange }: ScorecardPanelProps) {
  const pills: {
    id: ClaimVerdict | 'ALL';
    label: string;
    count: number;
    icon: typeof CheckCircle2;
    tone: string;
  }[] = [
    {
      id: 'ALL',
      label: 'All Claims',
      count: metrics.checkworthyClaims,
      icon: ShieldCheck,
      tone: 'border-slate-700 bg-slate-800/80 text-slate-200',
    },
    {
      id: 'CONTRADICTED',
      label: 'Contradicted',
      count: metrics.contradictedCount,
      icon: AlertTriangle,
      tone: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
    },
    {
      id: 'UNSUPPORTED',
      label: 'Unsupported',
      count: metrics.unsupportedCount,
      icon: FileWarning,
      tone: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
    },
    {
      id: 'PARTIAL',
      label: 'Partial',
      count: metrics.partialCount,
      icon: HelpCircle,
      tone: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
    },
    {
      id: 'SUPPORTED',
      label: 'Supported',
      count: metrics.supportedCount,
      icon: CheckCircle2,
      tone: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    },
  ];

  return (
    <section
      aria-label="Audit Scorecard"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg shadow-slate-950/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl border text-center ${GRADE_STYLE[metrics.grade]}`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider opacity-80">Grade</span>
            <span className="text-2xl font-bold leading-none" data-testid="trust-grade">
              {metrics.grade}
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tabular-nums text-white" data-testid="trust-index">
                {metrics.trustIndex}
              </span>
              <span className="text-sm text-slate-400">/ 100 Trust & Readiness Index</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {metrics.checkworthyClaims} check-worthy claims audited across {metrics.totalSentences} sentences
              {metrics.danglingCitations.length > 0 &&
                ` • ${metrics.danglingCitations.length} dangling citation(s)`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter claims by verdict">
          {pills.map((pill) => {
            const Icon = pill.icon;
            const isActive = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onFilterChange(pill.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${pill.tone} ${
                  isActive ? 'ring-2 ring-indigo-400 ring-offset-1 ring-offset-slate-950' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{pill.label}</span>
                <span className="rounded bg-slate-950/50 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricBar
          label="Source Grounding"
          value={metrics.groundingScore}
          hint="Weighted proportion of check-worthy claims supported by source excerpts"
        />
        <MetricBar
          label="Citation Integrity"
          value={metrics.citationIntegrityScore}
          hint="Resolved inline references vs. dangling or missing citations"
        />
        <MetricBar
          label="Epistemic Calibration"
          value={metrics.epistemicCalibrationScore}
          hint="Absence of epistemic overclaiming, causal leaps, and polarity conflicts"
        />
        <MetricBar
          label="Numeric Fidelity"
          value={metrics.numericFidelityScore}
          hint="Quantitative alignment between claims and cited evidence"
        />
      </div>
    </section>
  );
}
