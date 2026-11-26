import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileJson, ShieldCheck } from 'lucide-react';
import { SAMPLE_WORKSPACES } from './data/sampleDocuments';
import { runAudit } from './engine/auditPipeline';
import { exportAuditMarkdown } from './engine/remediationEngine';
import { detectChromeBuiltInAI } from './engine/aiProvider';
import type { AICritiqueConfig, ClaimVerdict, SourceDocument } from './types/audit';
import { ScorecardPanel } from './components/ScorecardPanel';
import { AnnotatedManuscript } from './components/AnnotatedManuscript';
import { ClaimInspector } from './components/ClaimInspector';
import { SourcesManager } from './components/SourcesManager';
import { ResponsibleAIPanel } from './components/ResponsibleAIPanel';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function App() {
  const initialSample = SAMPLE_WORKSPACES[0];
  const [activeSampleId, setActiveSampleId] = useState<string>(initialSample.id);
  const [documentText, setDocumentText] = useState<string>(initialSample.documentText);
  const [sources, setSources] = useState<SourceDocument[]>(initialSample.sources);
  const [activeFilter, setActiveFilter] = useState<ClaimVerdict | 'ALL'>('ALL');
  const [editMode, setEditMode] = useState<boolean>(false);
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState<boolean>(false);
  const [chromeAIAvailable, setChromeAIAvailable] = useState<boolean>(false);
  const [aiConfig, setAiConfig] = useState<AICritiqueConfig>({
    mode: 'LOCAL_NLP',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  });

  useEffect(() => {
    let mounted = true;
    detectChromeBuiltInAI().then((avail) => {
      if (mounted) setChromeAIAvailable(avail);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const report = useMemo(() => runAudit(documentText, sources), [documentText, sources]);

  const checkworthyClaims = useMemo(
    () =>
      report.claims.filter(
        (c) => c.isCheckworthy && (activeFilter === 'ALL' || c.verdict === activeFilter)
      ),
    [report.claims, activeFilter]
  );

  const selectedClaim = useMemo(() => {
    if (selectedClaimId) {
      const found = report.claims.find((c) => c.id === selectedClaimId && c.isCheckworthy);
      if (found) return found;
    }
    return checkworthyClaims[0] ?? report.claims.find((c) => c.isCheckworthy) ?? null;
  }, [report.claims, checkworthyClaims, selectedClaimId]);

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_WORKSPACES.find((s) => s.id === sampleId);
    if (!sample) return;
    setActiveSampleId(sample.id);
    setDocumentText(sample.documentText);
    setSources(sample.sources);
    setActiveFilter('ALL');
    setSelectedClaimId(null);
    setEditMode(false);
  };

  const handleAddSource = (newSource: SourceDocument) => {
    setSources((prev) => [...prev, newSource]);
  };

  const handleRemoveSource = (id: string) => {
    setSources((prev) => prev.filter((s) => s.id !== id));
  };

  const handleApplyRewrite = (claimId: string, rewrittenSentence: string) => {
    const target = report.claims.find((c) => c.id === claimId);
    if (!target) return;
    const updated =
      documentText.slice(0, target.start) + rewrittenSentence + documentText.slice(target.end);
    setDocumentText(updated);
  };

  const handleCopyMarkdown = async () => {
    const md = exportAuditMarkdown(report);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMarkdown(true);
      setTimeout(() => setCopiedMarkdown(false), 2000);
    } catch {
      triggerDownload('citeslay-audit-report.md', md, 'text/markdown;charset=utf-8');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/90 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/40">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">CiteSlay AI</h1>
                <span className="rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                  SLAY HACKS 2026
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Local-First Claim Verification, Citation Integrity & Responsible AI Auditor
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              {copiedMarkdown ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedMarkdown ? 'Copied Markdown' : 'Copy Markdown'}
            </button>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  'citeslay-audit-report.md',
                  exportAuditMarkdown(report),
                  'text/markdown;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export .MD
            </button>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  'citeslay-evidence-bundle.json',
                  JSON.stringify(report, null, 2),
                  'application/json;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <FileJson className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Sample Presets */}
        <section aria-label="Sample Workspaces" className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Load Scenario:
          </span>
          {SAMPLE_WORKSPACES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleLoadSample(sample.id)}
              className={`rounded-xl border px-3.5 py-1.5 text-xs font-medium transition ${
                activeSampleId === sample.id
                  ? 'border-indigo-500 bg-indigo-500/20 text-white'
                  : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
              title={sample.description}
            >
              {sample.label}
            </button>
          ))}
        </section>

        <ScorecardPanel
          metrics={report.metrics}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <AnnotatedManuscript
              documentText={documentText}
              claims={report.claims}
              selectedClaimId={selectedClaim?.id ?? null}
              activeFilter={activeFilter}
              editMode={editMode}
              onToggleEditMode={setEditMode}
              onDocumentChange={setDocumentText}
              onSelectClaim={(id) => setSelectedClaimId(id)}
            />

            <SourcesManager
              sources={sources}
              danglingCitations={report.metrics.danglingCitations}
              onAddSource={handleAddSource}
              onRemoveSource={handleRemoveSource}
            />
          </div>

          <div className="space-y-6 lg:col-span-5">
            <ClaimInspector
              claim={selectedClaim}
              aiConfig={aiConfig}
              onApplyRewrite={handleApplyRewrite}
            />

            {/* Compact Claim Queue */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Audited Claims Queue ({checkworthyClaims.length})
              </h2>
              <div className="mt-3 space-y-2">
                {checkworthyClaims.length === 0 ? (
                  <p className="text-xs text-slate-400">No claims match the active filter.</p>
                ) : (
                  checkworthyClaims.map((claim) => (
                    <button
                      key={claim.id}
                      type="button"
                      onClick={() => setSelectedClaimId(claim.id)}
                      className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                        selectedClaim?.id === claim.id
                          ? 'border-indigo-500 bg-indigo-500/15 text-white'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">
                          Claim #{claim.index} • {claim.kind}
                        </span>
                        <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold">
                          {claim.verdict}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-slate-400">{claim.text}</p>
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>

        <ResponsibleAIPanel
          aiConfig={aiConfig}
          chromeAIAvailable={chromeAIAvailable}
          recommendations={report.topRecommendations}
          onConfigChange={setAiConfig}
        />
      </main>
    </div>
  );
}

export default App;
