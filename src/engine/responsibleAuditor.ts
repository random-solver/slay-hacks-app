import type { AuditMetrics, AuditedClaim, ResponsibleFlag } from '../types/audit';
import type { ExtractedClaim } from './claimExtractor';
import type { EntailmentEvaluation } from './entailmentEngine';

const OVERCLAIM_PATTERNS: { regex: RegExp; replacement: string; explanation: string }[] = [
  {
    regex: /\bproves?\s+(?:beyond\s+doubt\s+)?that\b/gi,
    replacement: 'suggests that',
    explanation: 'Empirical evidence rarely "proves" universal claims; prefer calibrated phrasing ("indicates", "suggests").',
  },
  {
    regex: /\bguarantees?\b/gi,
    replacement: 'is associated with',
    explanation: '"Guarantees" overstates certainty without deterministic bounds.',
  },
  {
    regex: /\b(?:100%|always|never|undeniably|unquestionably|conclusively)\b/gi,
    replacement: 'consistently',
    explanation: 'Absolute epistemic quantifiers ("100%", "always", "never", "undeniably") risk overclaiming beyond sample scope.',
  },
  {
    regex: /\beliminates?\s+all\b/gi,
    replacement: 'substantially reduces',
    explanation: '"Eliminates all" asserts zero residual risk without complete population proof.',
  },
  {
    regex: /\bcures?\b/gi,
    replacement: 'treats or alleviates symptoms of',
    explanation: 'Clinical efficacy language should distinguish symptomatic improvement from curative proof.',
  },
];

const SENSATIONAL_PATTERN =
  /\b(?:revolutionary|groundbreaking|miracle|game-changing|flawless|foolproof|shocking|catastrophic)\b/gi;

const CAUSAL_LEAP_PATTERN = /\b(?:causes?|caused|leads?\s+to|results?\s+in)\b/i;
const STUDY_CONTROL_QUALIFIER =
  /\b(?:randomized|controlled\s+trial|rct|meta-analysis|cohort|experiment|study|associated\s+with|correlated)\b/i;

export function auditResponsibleUse(
  claim: ExtractedClaim,
  evalResult: EntailmentEvaluation
): { flags: ResponsibleFlag[]; suggestedRewrite: string | null } {
  const flags: ResponsibleFlag[] = [];
  let rewriteCandidate = claim.text;
  let modified = false;

  // 1. Epistemic overclaiming
  for (const pat of OVERCLAIM_PATTERNS) {
    const match = claim.text.match(pat.regex);
    if (match) {
      flags.push({
        type: 'EPISTEMIC_OVERCLAIM',
        severity: 'MEDIUM',
        phrase: match[0],
        explanation: pat.explanation,
      });
      rewriteCandidate = rewriteCandidate.replace(pat.regex, pat.replacement);
      modified = true;
    }
  }

  // 2. Sensational framing
  const sensMatch = claim.text.match(SENSATIONAL_PATTERN);
  if (sensMatch) {
    flags.push({
      type: 'SENSATIONAL_FRAMING',
      severity: 'LOW',
      phrase: sensMatch[0],
      explanation: 'Loaded or promotional adjectives reduce objectivity in technical/research writing.',
    });
  }

  // 3. Unqualified causal leap without experimental/study qualifier or strong support
  if (
    claim.kind === 'CAUSAL' &&
    CAUSAL_LEAP_PATTERN.test(claim.text) &&
    !STUDY_CONTROL_QUALIFIER.test(claim.text) &&
    evalResult.verdict !== 'SUPPORTED'
  ) {
    const m = claim.text.match(CAUSAL_LEAP_PATTERN);
    flags.push({
      type: 'CAUSAL_LEAP',
      severity: 'MEDIUM',
      phrase: m?.[0] ?? 'causal claim',
      explanation: 'Causal language used without citing a controlled/experimental design or verified backing.',
    });
  }

  // 4. Uncited quantitative claim
  if (claim.kind === 'QUANTITATIVE' && claim.citations.length === 0) {
    flags.push({
      type: 'UNCITED_STATISTIC',
      severity: 'HIGH',
      phrase: evalResult.numericComparisons[0]?.claimValue.raw ?? 'statistic',
      explanation: 'Quantitative assertion lacks an inline citation to a verifiable primary source.',
    });
    rewriteCandidate = `${rewriteCandidate.replace(/\.$/, '')} [Citation Needed].`;
    modified = true;
  }

  // 5. Dangling citations
  for (const c of claim.citations) {
    if (c.resolvedSourceId === null) {
      flags.push({
        type: 'DANGLING_CITATION',
        severity: 'HIGH',
        phrase: c.raw,
        explanation: `Citation ${c.raw} does not match any loaded source in the bibliography/sources panel.`,
      });
    }
  }

  // 6. Numeric mismatch
  for (const nc of evalResult.numericComparisons) {
    if (nc.status === 'MISMATCH' && nc.sourceValue) {
      flags.push({
        type: 'NUMERIC_MISMATCH',
        severity: 'HIGH',
        phrase: nc.claimValue.raw,
        explanation: nc.note,
      });
      rewriteCandidate = rewriteCandidate.replace(nc.claimValue.raw, nc.sourceValue.raw);
      modified = true;
    }
  }

  // 7. Polarity conflict
  if (evalResult.polarityConflict) {
    flags.push({
      type: 'POLARITY_CONFLICT',
      severity: 'HIGH',
      phrase: 'polarity/negation',
      explanation: evalResult.polarityConflict,
    });
  }

  return {
    flags,
    suggestedRewrite: modified ? rewriteCandidate : null,
  };
}

export function computeAuditMetrics(claims: AuditedClaim[]): AuditMetrics {
  const checkworthy = claims.filter((c) => c.isCheckworthy);
  const totalCheck = checkworthy.length;

  let supportedCount = 0;
  let partialCount = 0;
  let unsupportedCount = 0;
  let contradictedCount = 0;

  const danglingSet = new Set<string>();
  let totalCitations = 0;
  let resolvedCitations = 0;

  let overclaimPenalty = 0;
  let totalNums = 0;
  let matchedNums = 0;
  let mismatchedNums = 0;

  for (const c of checkworthy) {
    if (c.verdict === 'SUPPORTED') supportedCount++;
    else if (c.verdict === 'PARTIAL') partialCount++;
    else if (c.verdict === 'UNSUPPORTED') unsupportedCount++;
    else if (c.verdict === 'CONTRADICTED') contradictedCount++;

    for (const cit of c.citations) {
      totalCitations++;
      if (cit.resolvedSourceId) resolvedCitations++;
      else danglingSet.add(cit.raw);
    }

    for (const flag of c.flags) {
      if (flag.type === 'EPISTEMIC_OVERCLAIM') overclaimPenalty += 12;
      else if (flag.type === 'CAUSAL_LEAP') overclaimPenalty += 10;
      else if (flag.type === 'SENSATIONAL_FRAMING') overclaimPenalty += 5;
      else if (flag.type === 'POLARITY_CONFLICT') overclaimPenalty += 15;
    }

    for (const nc of c.numericComparisons) {
      totalNums++;
      if (nc.status === 'MATCH') matchedNums++;
      else if (nc.status === 'MISMATCH') mismatchedNums++;
    }
  }

  const groundingScore =
    totalCheck === 0
      ? 100
      : Math.max(
          0,
          Math.round(((supportedCount * 1.0 + partialCount * 0.5 - contradictedCount * 0.4) / totalCheck) * 100)
        );

  const citationIntegrityScore =
    totalCitations === 0
      ? unsupportedCount === 0
        ? 100
        : Math.max(0, 100 - unsupportedCount * 20)
      : Math.round((resolvedCitations / totalCitations) * 100);

  const epistemicCalibrationScore = Math.max(0, Math.min(100, 100 - overclaimPenalty));

  const numericFidelityScore =
    totalNums === 0
      ? 100
      : Math.max(0, Math.round(((matchedNums - mismatchedNums * 0.75) / totalNums) * 100));

  const trustIndex = Math.round(
    0.4 * groundingScore +
      0.25 * citationIntegrityScore +
      0.2 * epistemicCalibrationScore +
      0.15 * numericFidelityScore
  );

  const grade: AuditMetrics['grade'] =
    trustIndex >= 90
      ? 'A'
      : trustIndex >= 78
        ? 'B'
        : trustIndex >= 64
          ? 'C'
          : trustIndex >= 48
            ? 'D'
            : 'F';

  return {
    totalSentences: claims.length,
    checkworthyClaims: totalCheck,
    supportedCount,
    partialCount,
    unsupportedCount,
    contradictedCount,
    danglingCitations: Array.from(danglingSet),
    groundingScore,
    citationIntegrityScore,
    epistemicCalibrationScore,
    numericFidelityScore,
    trustIndex,
    grade,
  };
}
