import type { AuditReport, AuditedClaim, SourceDocument } from '../types/audit';
import { extractClaims } from './claimExtractor';
import { SourceCorpus } from './entailmentEngine';
import { auditResponsibleUse, computeAuditMetrics } from './responsibleAuditor';
import { buildTopRecommendations } from './remediationEngine';

export function runAudit(documentText: string, sources: SourceDocument[]): AuditReport {
  const extracted = extractClaims(documentText, sources);
  const corpus = new SourceCorpus(sources);

  const auditedClaims: AuditedClaim[] = extracted.map((claim) => {
    if (!claim.isCheckworthy) {
      return {
        ...claim,
        verdict: 'SUPPORTED',
        confidence: 1,
        bestEvidence: null,
        alternativeEvidence: [],
        numericComparisons: [],
        polarityConflict: null,
        flags: [],
        suggestedRewrite: null,
        rationale: 'Transitional or structural sentence (not a factual/quantitative claim).',
      };
    }

    const evalResult = corpus.evaluateClaim(claim);
    const { flags, suggestedRewrite } = auditResponsibleUse(claim, evalResult);

    return {
      ...claim,
      verdict: evalResult.verdict,
      confidence: evalResult.confidence,
      bestEvidence: evalResult.bestEvidence,
      alternativeEvidence: evalResult.alternativeEvidence,
      numericComparisons: evalResult.numericComparisons,
      polarityConflict: evalResult.polarityConflict,
      flags,
      suggestedRewrite,
      rationale: evalResult.rationale,
    };
  });

  const metrics = computeAuditMetrics(auditedClaims);
  const topRecommendations = buildTopRecommendations(auditedClaims, metrics);

  return {
    timestamp: new Date().toISOString(),
    documentText,
    sources,
    claims: auditedClaims,
    metrics,
    topRecommendations,
  };
}
