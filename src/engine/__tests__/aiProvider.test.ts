import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectChromeBuiltInAI, runClaimAICritique } from '../aiProvider';
import { runAudit } from '../auditPipeline';
import { SAMPLE_WORKSPACES } from '../../data/sampleDocuments';

describe('AI Provider Adapter', () => {
  afterEach(() => {
    delete window.LanguageModel;
    delete window.ai;
    vi.restoreAllMocks();
  });

  it('runs deterministic local NLP critique without network calls', async () => {
    const report = runAudit(SAMPLE_WORKSPACES[0].documentText, SAMPLE_WORKSPACES[0].sources);
    const result = await runClaimAICritique(report.claims[1], { mode: 'LOCAL_NLP' });
    expect(result.providerLabel).toContain('Local Deterministic NLP Engine');
    expect(result.summary).toContain('CONTRADICTED');
    expect(result.suggestedEdit.length).toBeGreaterThan(10);
  });

  it('detects and invokes Chrome Built-in AI LanguageModel when present', async () => {
    const destroy = vi.fn();
    window.LanguageModel = {
      availability: async () => 'readily',
      create: async () => ({
        prompt: async () =>
          JSON.stringify({
            summary: 'Source contradicts the universal claim.',
            suggestedEdit: 'Alerts may assist triage alongside nurse review [2].',
          }),
        destroy,
      }),
    };

    expect(await detectChromeBuiltInAI()).toBe(true);
    const report = runAudit(SAMPLE_WORKSPACES[0].documentText, SAMPLE_WORKSPACES[0].sources);
    const res = await runClaimAICritique(report.claims[1], { mode: 'CHROME_PROMPT_API' });
    expect(res.providerLabel).toContain('Gemini Nano');
    expect(res.suggestedEdit).toContain('Alerts may assist triage');
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('validates BYOK API key presence and parses OpenAI-compatible responses', async () => {
    const report = runAudit(SAMPLE_WORKSPACES[0].documentText, SAMPLE_WORKSPACES[0].sources);
    await expect(
      runClaimAICritique(report.claims[0], { mode: 'BYOK_OPENAI', apiKey: '' })
    ).rejects.toThrow(/Enter an API key/i);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: 'Claim matches 41% charting reduction.',
                  suggestedEdit: 'No edit needed.',
                }),
              },
            },
          ],
        }),
      })
    );

    const res = await runClaimAICritique(report.claims[0], {
      mode: 'BYOK_OPENAI',
      apiKey: 'sk-test-session',
      model: 'gpt-4o-mini',
    });
    expect(res.providerLabel).toContain('gpt-4o-mini');
    expect(res.summary).toContain('41%');
  });
});
