import { Cpu, Info, KeyRound, ShieldAlert } from 'lucide-react';
import type { AICritiqueConfig, AIProviderMode } from '../types/audit';

interface ResponsibleAIPanelProps {
  aiConfig: AICritiqueConfig;
  chromeAIAvailable: boolean;
  recommendations: string[];
  onConfigChange: (config: AICritiqueConfig) => void;
}

export function ResponsibleAIPanel({
  aiConfig,
  chromeAIAvailable,
  recommendations,
  onConfigChange,
}: ResponsibleAIPanelProps) {
  const setMode = (mode: AIProviderMode) => {
    onConfigChange({ ...aiConfig, mode });
  };

  return (
    <section
      aria-label="Responsible AI & Inference Settings"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Priority Audit Recommendations</h2>
        </div>
        <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-300">
          {recommendations.map((rec, idx) => (
            <li key={idx} className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
              {idx + 1}. {rec}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-[11px] leading-5 text-slate-400">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <p>
            <strong>Responsible AI Disclosure:</strong> CiteSlay AI runs locally in your browser using deterministic BM25, TF-IDF cosine, bigram overlap, numeric cross-checks, and negation rules. Automated verdicts are decision-support signals, not a substitute for human peer review of full primary papers.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">AI Second-Opinion Engine</h2>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Choose between 100% offline NLP, Chrome Built-in AI (Gemini Nano), or an optional session-only BYOK endpoint.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setMode('LOCAL_NLP')}
            className={`rounded-xl border p-2.5 text-left text-xs transition ${
              aiConfig.mode === 'LOCAL_NLP'
                ? 'border-indigo-500 bg-indigo-500/15 text-white'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="font-semibold">Local NLP Engine</div>
            <div className="mt-0.5 text-[11px] opacity-80">Zero-network, deterministic</div>
          </button>

          <button
            type="button"
            onClick={() => setMode('CHROME_PROMPT_API')}
            className={`rounded-xl border p-2.5 text-left text-xs transition ${
              aiConfig.mode === 'CHROME_PROMPT_API'
                ? 'border-indigo-500 bg-indigo-500/15 text-white'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="font-semibold">Chrome Built-in AI</div>
            <div className="mt-0.5 text-[11px] opacity-80">
              {chromeAIAvailable ? 'Detected in browser' : 'Not detected (Chrome flag)'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('BYOK_OPENAI')}
            className={`rounded-xl border p-2.5 text-left text-xs transition ${
              aiConfig.mode === 'BYOK_OPENAI'
                ? 'border-indigo-500 bg-indigo-500/15 text-white'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="font-semibold">BYOK Endpoint</div>
            <div className="mt-0.5 text-[11px] opacity-80">Memory-only API key</div>
          </button>
        </div>

        {aiConfig.mode === 'BYOK_OPENAI' && (
          <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
              <KeyRound className="h-3.5 w-3.5" />
              <span>API key is kept strictly in browser memory and never persisted to disk.</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="password"
                aria-label="BYOK API Key"
                placeholder="sk-... (session memory only)"
                value={aiConfig.apiKey ?? ''}
                onChange={(e) => onConfigChange({ ...aiConfig, apiKey: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                aria-label="BYOK Model"
                placeholder="Model (e.g. gpt-4o-mini)"
                value={aiConfig.model ?? 'gpt-4o-mini'}
                onChange={(e) => onConfigChange({ ...aiConfig, model: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <input
              type="url"
              aria-label="BYOK Base URL"
              placeholder="Base URL (https://api.openai.com/v1)"
              value={aiConfig.baseUrl ?? 'https://api.openai.com/v1'}
              onChange={(e) => onConfigChange({ ...aiConfig, baseUrl: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        )}
      </div>
    </section>
  );
}
