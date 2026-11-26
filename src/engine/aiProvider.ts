import type { AICritiqueConfig, AICritiqueResult, AuditedClaim } from '../types/audit';

interface ChromeLanguageModelSession {
  prompt: (input: string) => Promise<string>;
  destroy?: () => void;
}

interface ChromeLanguageModelFactory {
  availability?: () => Promise<string>;
  create: (options?: { systemPrompt?: string }) => Promise<ChromeLanguageModelSession>;
}

declare global {
  interface Window {
    LanguageModel?: ChromeLanguageModelFactory;
    ai?: {
      languageModel?: {
        capabilities?: () => Promise<{ available: string }>;
        create: (options?: { systemPrompt?: string }) => Promise<ChromeLanguageModelSession>;
      };
    };
  }
}

export async function detectChromeBuiltInAI(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (window.LanguageModel) {
      const avail = window.LanguageModel.availability
        ? await window.LanguageModel.availability()
        : 'readily';
      return avail === 'readily' || avail === 'available' || avail === 'after-download';
    }
    if (window.ai?.languageModel) {
      const caps = window.ai.languageModel.capabilities
        ? await window.ai.languageModel.capabilities()
        : { available: 'readily' };
      return caps.available === 'readily' || caps.available === 'available';
    }
  } catch {
    return false;
  }
  return false;
}

function buildLocalCritique(claim: AuditedClaim): AICritiqueResult {
  const evidenceLine = claim.bestEvidence
    ? `Closest evidence (${claim.bestEvidence.sourceKey}, score ${claim.bestEvidence.combinedScore}): "${claim.bestEvidence.sentence}"`
    : 'No matching source passage found in loaded sources.';

  const flagSummary =
    claim.flags.length > 0
      ? `Flags: ${claim.flags.map((f) => `${f.type} (${f.phrase})`).join(', ')}.`
      : 'No responsible-AI framing flags detected.';

  return {
    providerLabel: 'Local Deterministic NLP Engine (Zero-Network)',
    summary: `Verdict ${claim.verdict} (${Math.round(claim.confidence * 100)}% confidence). ${claim.rationale} ${evidenceLine} ${flagSummary}`,
    suggestedEdit:
      claim.suggestedRewrite ??
      (claim.verdict === 'SUPPORTED'
        ? 'Claim is adequately backed by the cited source; no edit needed.'
        : `${claim.text.replace(/\.$/, '')} [Verify against primary source].`),
    caveat:
      'Generated deterministically using BM25, TF-IDF cosine, bigram overlap, numeric comparison, and lexical polarity rules. Enable Chrome Built-in AI or BYOK for neural synthesis.',
  };
}

function buildPrompt(claim: AuditedClaim): string {
  const sourceText = claim.bestEvidence
    ? `${claim.bestEvidence.sourceKey} (${claim.bestEvidence.sourceTitle}): "${claim.bestEvidence.sentence}"`
    : 'No matching source excerpt loaded.';
  return [
    'You are a careful scientific citation and claim auditor.',
    `Claim: "${claim.text}"`,
    `Local NLP verdict: ${claim.verdict} (${claim.rationale})`,
    `Matched Source Excerpt: ${sourceText}`,
    'Respond with JSON containing keys "summary" (2 concise sentences) and "suggestedEdit" (1 calibrated replacement sentence).',
  ].join('\n');
}

function parseJsonCritique(raw: string, providerLabel: string, fallback: AICritiqueResult): AICritiqueResult {
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        providerLabel,
        summary: raw.trim().slice(0, 500),
        suggestedEdit: fallback.suggestedEdit,
        caveat: 'External model returned unstructured text; review carefully against primary sources.',
      };
    }
    const parsed = JSON.parse(jsonMatch[0]) as { summary?: string; suggestedEdit?: string };
    return {
      providerLabel,
      summary: parsed.summary?.trim() || fallback.summary,
      suggestedEdit: parsed.suggestedEdit?.trim() || fallback.suggestedEdit,
      caveat: 'AI second-opinion synthesis; always verify exact numbers and citations against original documents.',
    };
  } catch {
    return {
      providerLabel,
      summary: raw.trim().slice(0, 500) || fallback.summary,
      suggestedEdit: fallback.suggestedEdit,
      caveat: 'Parsed with fallback formatting; verify directly against primary sources.',
    };
  }
}

export async function runClaimAICritique(
  claim: AuditedClaim,
  config: AICritiqueConfig
): Promise<AICritiqueResult> {
  const localFallback = buildLocalCritique(claim);

  if (config.mode === 'LOCAL_NLP') {
    return localFallback;
  }

  const prompt = buildPrompt(claim);

  if (config.mode === 'CHROME_PROMPT_API') {
    const factory = window.LanguageModel ?? window.ai?.languageModel;
    if (!factory) {
      throw new Error('Chrome Built-in AI (Prompt API) is not available in this browser.');
    }
    const session = await factory.create({
      systemPrompt: 'You audit factual claims against source excerpts for grounding, accuracy, and calibrated language.',
    });
    try {
      const output = await session.prompt(prompt);
      return parseJsonCritique(output, 'Chrome Built-in AI (Gemini Nano)', localFallback);
    } finally {
      session.destroy?.();
    }
  }

  if (config.mode === 'BYOK_OPENAI') {
    const apiKey = config.apiKey?.trim();
    if (!apiKey) {
      throw new Error('Enter an API key in session memory to use BYOK mode.');
    }
    const baseUrl = (config.baseUrl?.trim() || 'https://api.openai.com/v1').replace(/\/$/, '');
    const model = config.model?.trim() || 'gpt-4o-mini';

    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content: 'You are a meticulous citation and responsible AI auditor. Output concise JSON only.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!resp.ok) {
      const errTxt = await resp.text();
      throw new Error(`Provider returned HTTP ${resp.status}: ${errTxt.slice(0, 180)}`);
    }

    const data = (await resp.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content ?? '';
    return parseJsonCritique(content, `BYOK (${model})`, localFallback);
  }

  return localFallback;
}
