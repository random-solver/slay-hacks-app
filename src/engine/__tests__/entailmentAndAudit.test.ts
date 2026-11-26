import { describe, expect, it } from 'vitest';
import { runAudit } from '../auditPipeline';
import { exportAuditMarkdown } from '../remediationEngine';
import { compareNumbers, detectPolarityConflict, extractNumericTokens } from '../entailmentEngine';
import { SAMPLE_WORKSPACES } from '../../data/sampleDocuments';

describe('Entailment, Numeric Consistency & Polarity Detection', () => {
  it('detects numeric inflation mismatches while ignoring citation bracket numbers', () => {
    const claimNums = extractNumericTokens('Diagnostic LLM prompts showed 68% accuracy [3].');
    const sourceNums = extractNumericTokens('Diagnostic LLM prompts achieved a 52% accuracy rate.');
    expect(claimNums).toHaveLength(1);
    expect(claimNums[0].raw).toBe('68%');
    const cmp = compareNumbers(claimNums, sourceNums);
    expect(cmp[0].status).toBe('MISMATCH');
  });

  it('detects negation and directional antonym conflicts', () => {
    expect(
      detectPolarityConflict(
        'Automated alerts eliminated all missed ICU transfers.',
        'Automated alerts did not eliminate missed ICU transfers.'
      )
    ).toBeTruthy();

    expect(
      detectPolarityConflict(
        'Grid-forming inverters increased renewable curtailment by 14%.',
        'Grid-forming inverters decreased renewable curtailment by 14%.'
      )
    ).toBeTruthy();
  });
});

describe('End-to-end Audit Pipeline', () => {
  it('audits the healthcare sample with accurate verdicts, flags, and rewrite suggestions', () => {
    const healthcare = SAMPLE_WORKSPACES[0];
    const report = runAudit(healthcare.documentText, healthcare.sources);

    expect(report.metrics.checkworthyClaims).toBe(4);
    expect(report.claims[0].verdict).toBe('SUPPORTED');
    expect(report.claims[1].verdict).toBe('CONTRADICTED');
    expect(report.claims[1].flags.some((f) => f.type === 'EPISTEMIC_OVERCLAIM')).toBe(true);
    expect(report.claims[1].flags.some((f) => f.type === 'POLARITY_CONFLICT')).toBe(true);
    expect(report.claims[2].verdict).toBe('CONTRADICTED');
    expect(report.claims[2].flags.some((f) => f.type === 'NUMERIC_MISMATCH')).toBe(true);
    expect(report.claims[3].verdict).toBe('UNSUPPORTED');
    expect(report.metrics.danglingCitations).toContain('[4]');

    const md = exportAuditMarkdown(report);
    expect(md).toContain('CiteSlay AI — Verification & Responsible AI Audit Report');
    expect(md).toContain('CONTRADICTED');
    expect(md).toContain('[4]');
  });

  it('awards a high trust score when claims are well-grounded and calibrated', () => {
    const edtech = SAMPLE_WORKSPACES[2];
    const report = runAudit(edtech.documentText, edtech.sources);
    expect(report.metrics.contradictedCount).toBe(0);
    expect(report.metrics.supportedCount).toBeGreaterThanOrEqual(2);
    expect(report.metrics.trustIndex).toBeGreaterThanOrEqual(80);
  });

  it('handles empty documents and missing sources gracefully', () => {
    const emptyReport = runAudit('', []);
    expect(emptyReport.metrics.checkworthyClaims).toBe(0);
    expect(emptyReport.metrics.trustIndex).toBe(100);

    const noSourceReport = runAudit('Solar capacity grew by 50% in 2025.', []);
    expect(noSourceReport.claims[0].verdict).toBe('UNSUPPORTED');
    expect(noSourceReport.claims[0].flags.some((f) => f.type === 'UNCITED_STATISTIC')).toBe(true);
  });
});
