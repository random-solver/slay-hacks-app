# CiteSlay AI — Local-First Claim Verification, Citation & Responsible AI Auditor

Built for **SLAY HACKS 2026** (`https://slayy-hacks.devpost.com/`).

**Live Demo:** https://random-solver.github.io/slay-hacks-app/  
**Source Repository:** https://github.com/random-solver/slay-hacks-app

---

## Problem Statement
AI-generated drafts, student essays, policy briefs, and literature reviews frequently blend real findings with hallucinated citations, inflated percentages, polarity reversals (claiming a study showed an increase when it showed a decrease), and epistemic overclaiming ("proves beyond doubt", "100%", "eliminates all"). Reviewing every sentence manually against primary excerpts is slow and error-prone.

**CiteSlay AI** solves this right in the browser with zero backend cost or mandatory API keys. Users paste a draft alongside reference excerpts (`[1]`, `(Author, 2024)`, URLs, DOIs, arXiv IDs) and immediately receive:
1. **Sentence-Level Claim Extraction & Citation Linking** — distinguishes quantitative, causal, and policy claims from transitional prose and flags dangling citations.
2. **BM25 + TF-IDF Cosine + Bigram Entailment Scoring** — ranks matching passages in linked primary sources (and searches across all loaded sources when a citation is missing).
3. **Numeric Fidelity & Polarity Consistency Checks** — extracts percentages, currency, multipliers, and years (ignoring bracketed citation numbers), catching subtle discrepancies (`68%` vs `52%`) and negation/antonym flips (`eliminated` vs `did not eliminate`, `increased` vs `decreased`).
4. **Responsible AI & Epistemic Calibration Audit** — flags epistemic overclaiming, unqualified causal leaps, uncited statistics, and sensational framing, generating one-click calibrated rewrites.
5. **Optional AI Second-Opinion Engine** — supports **100% offline deterministic NLP** by default, **Chrome Built-in AI (`LanguageModel` / Gemini Nano)** when enabled in Chrome, or an optional **session-memory-only BYOK OpenAI-compatible endpoint**.

---

## Architecture

```
src/
├── types/audit.ts                 # Strict TypeScript domain contracts
├── engine/
│   ├── nlp.ts                     # Abbreviation-safe sentence splitter, stemmer, LexicalIndex (BM25 + TF-IDF cosine + bigrams)
│   ├── claimExtractor.ts          # Check-worthy claim classifier & citation parser ([1], [1-3], (Author, YYYY), URL, DOI, arXiv)
│   ├── entailmentEngine.ts        # Numeric/unit cross-checker, negation & antonym polarity detector, SourceCorpus scorer
│   ├── responsibleAuditor.ts      # Epistemic overclaim/causal-leap detector & composite Trust & Readiness Index (0–100, A–F)
│   ├── remediationEngine.ts       # Priority recommendations & Markdown report exporter
│   ├── auditPipeline.ts           # End-to-end audit orchestrator
│   └── aiProvider.ts              # Local NLP fallback + Chrome Built-in AI + BYOK OpenAI-compatible adapter
├── data/sampleDocuments.ts        # 3 interactive domain scenarios (Healthcare AI, Clean Energy Grid, EdTech Tutoring)
└── components/                    # React + Tailwind workspace (Scorecard, AnnotatedManuscript, ClaimInspector, SourcesManager, ResponsibleAIPanel)
```

---

## Local Setup, Verification & Build

### Prerequisites
- Node.js 20+ (verified on Node v24.20.0)
- npm 10+

### Commands
```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Type-check
npm run typecheck

# Lint
npm run lint

# Run automated unit + component integration tests (Vitest + Testing Library)
npm test

# Production build (outputs to dist/)
npm run build
```

---

## Responsible AI Disclosure
- CiteSlay AI runs locally in the browser by default; no manuscript text or source excerpts leave your device unless you explicitly opt into **BYOK Endpoint** mode.
- Automated grounding verdicts and calibration suggestions are decision-support signals, not a substitute for reading full primary sources.
- BYOK API keys are kept strictly in React component memory for the active tab session and are never persisted to `localStorage`, `sessionStorage`, or git.

---

## License
Released under the [MIT License](./LICENSE).
