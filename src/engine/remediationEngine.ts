import type { AuditMetrics, AuditReport, AuditedClaim } from '../types/audit';

export function buildTopRecommendations(claims: AuditedClaim[], metrics: AuditMetrics): string[] {
  const recs: string[] = [];

  if (metrics.contradictedCount > 0) {
    const first = claims.find((c) => c.verdict === 'CONTRADICTED');
    recs.push(
      `Resolve ${metrics.contradictedCount} contradicted claim(s) immediately (starting with Claim #${first?.index ?? 1}: ${first?.rationale ?? 'verify polarity and numeric fidelity'}).`
    );
  }

  if (metrics.danglingCitations.length > 0) {
    recs.push(
      `Link or remove ${metrics.danglingCitations.length} dangling citation(s): ${metrics.danglingCitations.join(', ')}.`
    );
  }

  if (metrics.unsupportedCount > 0) {
    recs.push(
      `Add primary evidence or attenuate ${metrics.unsupportedCount} unsupported claim(s) that lack grounding in loaded sources.`
    );
  }

  const overclaimCount = claims.filter((c) =>
    c.flags.some((f) => f.type === 'EPISTEMIC_OVERCLAIM' || f.type === 'CAUSAL_LEAP')
  ).length;
  if (overclaimCount > 0) {
    recs.push(
      `Calibrate certainty and causal framing on ${overclaimCount} claim(s) flagged for epistemic overclaiming or causal leaps.`
    );
  }

  if (recs.length === 0) {
    recs.push('All check-worthy claims are aligned with loaded primary sources and well-calibrated.');
  }

  return recs;
}

export function exportAuditMarkdown(report: AuditReport): string {
  const { metrics, claims, sources, topRecommendations, timestamp } = report;
  const lines: string[] = [];

  lines.push('# CiteSlay AI — Verification & Responsible AI Audit Report');
  lines.push(`- **Generated**: ${timestamp}`);
  lines.push(`- **Trust & Readiness Index**: **${metrics.trustIndex}/100 (Grade ${metrics.grade})**`);
  lines.push(`- **Grounding**: ${metrics.groundingScore}% | **Citation Integrity**: ${metrics.citationIntegrityScore}% | **Epistemic Calibration**: ${metrics.epistemicCalibrationScore}% | **Numeric Fidelity**: ${metrics.numericFidelityScore}%`);
  lines.push(
    `- **Claims Summary**: ${metrics.supportedCount} Supported, ${metrics.partialCount} Partial, ${metrics.unsupportedCount} Unsupported, ${metrics.contradictedCount} Contradicted (${metrics.checkworthyClaims} check-worthy out of ${metrics.totalSentences} sentences)`
  );
  lines.push('');

  lines.push('## Priority Recommendations');
  topRecommendations.forEach((r, idx) => {
    lines.push(`${idx + 1}. ${r}`);
  });
  lines.push('');

  lines.push('## Claim-by-Claim Audit');
  for (const c of claims.filter((item) => item.isCheckworthy)) {
    lines.push(`### Claim #${c.index} — \`${c.verdict}\` (${Math.round(c.confidence * 100)}% confidence)`);
    lines.push(`> ${c.text}`);
    lines.push(`- **Rationale**: ${c.rationale}`);
    if (c.bestEvidence) {
      lines.push(
        `- **Matched Source (${c.bestEvidence.sourceKey} — ${c.bestEvidence.sourceTitle})**: "${c.bestEvidence.sentence}" (score: ${c.bestEvidence.combinedScore})`
      );
    }
    if (c.flags.length > 0) {
      lines.push(
        `- **Responsible AI Flags**: ${c.flags.map((f) => `[${f.severity}] ${f.type} ("${f.phrase}")`).join('; ')}`
      );
    }
    if (c.suggestedRewrite) {
      lines.push(`- **Suggested Calibrated Rewrite**: ${c.suggestedRewrite}`);
    }
    lines.push('');
  }

  lines.push('## Loaded Sources');
  if (sources.length === 0) {
    lines.push('_No sources loaded._');
  } else {
    for (const s of sources) {
      lines.push(`- **${s.citationKey}** — ${s.title}${s.url ? ` (${s.url})` : ''}`);
    }
  }

  return lines.join('\n');
}
