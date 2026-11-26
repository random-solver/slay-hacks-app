import type {
  ClaimVerdict,
  EvidenceMatch,
  NumericComparison,
  NumericToken,
  SourceDocument,
} from '../types/audit';
import { bigrams, jaccardSimilarity, LexicalIndex, splitSentencesWithSpans, tokenize } from './nlp';
import type { ExtractedClaim } from './claimExtractor';

interface IndexedSourceSentence {
  id: string;
  sourceId: string;
  sourceTitle: string;
  sourceKey: string;
  text: string;
}

const MULTIPLIER_MAP: Record<string, number> = {
  k: 1_000,
  thousand: 1_000,
  m: 1_000_000,
  million: 1_000_000,
  b: 1_000_000_000,
  bn: 1_000_000_000,
  billion: 1_000_000_000,
};

const NEGATION_MARKERS = [
  /\bnot\b/i,
  /\bno\s+(?:significant|meaningful|statistically|evidence|difference|reduction|increase|effect|impact|improvement)\b/i,
  /\bnever\b/i,
  /\bnone\b/i,
  /\bfailed\s+to\b/i,
  /\bunable\s+to\b/i,
  /\bwithout\b/i,
  /\bneither\b/i,
  /\bcontrary\s+to\b/i,
  /\bcontradicts?\b/i,
  /\bdisproves?\b/i,
  /\bdoes\s+not\b/i,
  /\bdid\s+not\b/i,
  /\bdo\s+not\b/i,
  /\bcannot\b/i,
  /\bcan't\b/i,
  /\bwon't\b/i,
  /\bisn't\b/i,
  /\baren't\b/i,
];

const ANTONYM_PAIRS: [RegExp, RegExp, string][] = [
  [/\b(?:increas(?:e|es|ed|ing)|ris(?:e|es|ing)|rose|grow(?:s|th|ing)?|higher|more|boost(?:s|ed|ing)?)\b/i, /\b(?:decreas(?:e|es|ed|ing)|reduc(?:e|es|ed|ing)|declin(?:e|es|ed|ing)|drop(?:s|ped|ping)?|lower|fewer|less)\b/i, 'direction of change (increase vs. decrease)'],
  [/\b(?:improv(?:e|es|ed|ing)|enhanc(?:e|es|ed|ing)|outperform(?:s|ed|ing)?|acceler(?:ate|ates|ated))\b/i, /\b(?:worsen(?:s|ed|ing)?|degrad(?:e|es|ed|ing)|underperform(?:s|ed|ing)?|slow(?:s|ed|ing)?)\b/i, 'outcome direction (improvement vs. degradation)'],
  [/\b(?:safe|benign|harmless|effective|beneficial)\b/i, /\b(?:unsafe|harmful|toxic|ineffective|detrimental)\b/i, 'safety/efficacy polarity'],
  [/\b(?:approv(?:e|es|ed)|permit(?:s|ted)?|allow(?:s|ed)?|support(?:s|ed)?)\b/i, /\b(?:reject(?:s|ed)?|prohibit(?:s|ed)?|ban(?:s|ned)?|oppos(?:e|es|ed)?)\b/i, 'stance polarity'],
];

/**
 * Extracts quantitative tokens while stripping inline citation brackets [1] so
 * citation numbers are never confused with empirical measurements.
 */
export function extractNumericTokens(text: string): NumericToken[] {
  const withoutCitations = text
    .replace(/\[[0-9,\s-]+\]/g, ' ')
    .replace(/\([^)]*\b(?:19|20)\d{2}[a-z]?\)/g, ' ');

  const regex = /(\$)?\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(%|(?:percent|percentage|million|billion|thousand|bn|m|k|x|times|fold|ms|sec|seconds|minutes|hours|days|years|gw|mw|kw|twh|mg|kg)\b)?/gi;
  const tokens: NumericToken[] = [];
  let m: RegExpExecArray | null;

  while ((m = regex.exec(withoutCitations)) !== null) {
    const raw = m[0].trim();
    const currency = Boolean(m[1]);
    const num = Number(m[2].replace(/,/g, ''));
    if (!Number.isFinite(num)) continue;
    const unitRaw = (m[3] ?? '').toLowerCase();
    const isPercentage = unitRaw === '%' || unitRaw === 'percent' || unitRaw === 'percentage';
    const isYear = !currency && !unitRaw && Number.isInteger(num) && num >= 1900 && num <= 2099;

    const multiplier = MULTIPLIER_MAP[unitRaw] ?? 1;
    const normalizedUnit = isPercentage ? '%' : currency ? `USD${multiplier > 1 ? '' : ''}` : unitRaw;
    const scaledValue = multiplier > 1 ? num * multiplier : num;

    tokens.push({
      raw,
      value: scaledValue,
      unit: normalizedUnit,
      isPercentage,
      isCurrency: currency,
      isYear,
    });
  }

  return tokens;
}

export function compareNumbers(claimNums: NumericToken[], sourceNums: NumericToken[]): NumericComparison[] {
  const comparisons: NumericComparison[] = [];

  for (const cNum of claimNums) {
    if (cNum.isYear) {
      const sameYear = sourceNums.find((s) => s.isYear && s.value === cNum.value);
      const diffYear = sourceNums.find((s) => s.isYear && s.value !== cNum.value);
      if (sameYear) {
        comparisons.push({
          claimValue: cNum,
          sourceValue: sameYear,
          status: 'MATCH',
          note: `Year ${cNum.raw} matches source (${sameYear.raw}).`,
        });
      } else if (diffYear) {
        comparisons.push({
          claimValue: cNum,
          sourceValue: diffYear,
          status: 'MISMATCH',
          note: `Claim references year ${cNum.raw}, whereas matched source states ${diffYear.raw}.`,
        });
      } else {
        comparisons.push({
          claimValue: cNum,
          sourceValue: null,
          status: 'UNVERIFIED',
          note: `Year ${cNum.raw} not found in matched source sentence.`,
        });
      }
      continue;
    }

    const candidates = sourceNums.filter((s) => !s.isYear);
    if (candidates.length === 0) {
      comparisons.push({
        claimValue: cNum,
        sourceValue: null,
        status: 'UNVERIFIED',
        note: `No comparable quantity for "${cNum.raw}" found in matched source sentence.`,
      });
      continue;
    }

    // Prefer same-kind unit comparisons (e.g. % vs %, currency vs currency)
    const sameKind = candidates.filter(
      (s) =>
        (cNum.isPercentage && s.isPercentage) ||
        (cNum.isCurrency && s.isCurrency) ||
        (!cNum.isPercentage && !cNum.isCurrency && !s.isPercentage && !s.isCurrency)
    );
    const pool = sameKind.length > 0 ? sameKind : candidates;

    let bestMatch = pool[0];
    let bestRelDiff = Infinity;
    for (const s of pool) {
      const denom = Math.max(Math.abs(s.value), 1e-6);
      const rel = Math.abs(cNum.value - s.value) / denom;
      if (rel < bestRelDiff) {
        bestRelDiff = rel;
        bestMatch = s;
      }
    }

    // Allow tiny rounding tolerance (<= 3% relative or <= 0.5pp for percentages)
    const absDiff = Math.abs(cNum.value - bestMatch.value);
    const isClose = bestRelDiff <= 0.03 || (cNum.isPercentage && bestMatch.isPercentage && absDiff <= 0.5);

    if (isClose) {
      comparisons.push({
        claimValue: cNum,
        sourceValue: bestMatch,
        status: 'MATCH',
        note: `Quantity "${cNum.raw}" aligns with source value "${bestMatch.raw}".`,
      });
    } else {
      comparisons.push({
        claimValue: cNum,
        sourceValue: bestMatch,
        status: 'MISMATCH',
        note: `Numeric discrepancy: claim states "${cNum.raw}" while source states "${bestMatch.raw}".`,
      });
    }
  }

  return comparisons;
}

export function detectPolarityConflict(claimText: string, sourceText: string): string | null {
  const claimNegCount = NEGATION_MARKERS.reduce((acc, re) => acc + (re.test(claimText) ? 1 : 0), 0);
  const sourceNegCount = NEGATION_MARKERS.reduce((acc, re) => acc + (re.test(sourceText) ? 1 : 0), 0);

  if ((claimNegCount === 0 && sourceNegCount > 0) || (claimNegCount > 0 && sourceNegCount === 0)) {
    return 'Polarity mismatch: negation marker present in only one of the claim or matched source sentence.';
  }

  for (const [posRe, negRe, label] of ANTONYM_PAIRS) {
    const claimPos = posRe.test(claimText);
    const claimNeg = negRe.test(claimText);
    const srcPos = posRe.test(sourceText);
    const srcNeg = negRe.test(sourceText);

    if ((claimPos && !claimNeg && srcNeg && !srcPos) || (claimNeg && !claimPos && srcPos && !srcNeg)) {
      return `Directional conflict detected on ${label}.`;
    }
  }

  return null;
}

export interface EntailmentEvaluation {
  verdict: ClaimVerdict;
  confidence: number;
  bestEvidence: EvidenceMatch | null;
  alternativeEvidence: EvidenceMatch[];
  numericComparisons: NumericComparison[];
  polarityConflict: string | null;
  rationale: string;
}

export class SourceCorpus {
  private readonly sentences: IndexedSourceSentence[] = [];
  private readonly index: LexicalIndex;

  constructor(sources: SourceDocument[]) {
    let seq = 0;
    for (const src of sources) {
      const spans = splitSentencesWithSpans(src.excerpt);
      for (const sp of spans) {
        seq++;
        this.sentences.push({
          id: `src-sent-${seq}`,
          sourceId: src.id,
          sourceTitle: src.title,
          sourceKey: src.citationKey,
          text: sp.text,
        });
      }
    }
    this.index = new LexicalIndex(this.sentences.map((s) => ({ id: s.id, text: s.text })));
  }

  evaluateClaim(claim: ExtractedClaim): EntailmentEvaluation {
    if (this.sentences.length === 0) {
      return {
        verdict: 'UNSUPPORTED',
        confidence: 0.9,
        bestEvidence: null,
        alternativeEvidence: [],
        numericComparisons: extractNumericTokens(claim.text).map((n) => ({
          claimValue: n,
          sourceValue: null,
          status: 'UNVERIFIED',
          note: `No source passages provided to verify "${n.raw}".`,
        })),
        polarityConflict: null,
        rationale: 'No source passages are loaded in the workspace.',
      };
    }

    const scores = this.index.score(claim.text);
    const claimBigrams = bigrams(tokenize(claim.text));
    const linkedSourceIds = new Set(
      claim.citations.map((c) => c.resolvedSourceId).filter((id): id is string => id !== null)
    );

    const ranked: EvidenceMatch[] = this.sentences.map((sent) => {
      const lex = scores.get(sent.id) ?? { bm25: 0, cosine: 0 };
      const sentBigrams = bigrams(tokenize(sent.text));
      const bigramOverlap = jaccardSimilarity(claimBigrams, sentBigrams);
      const combinedScore = 0.45 * lex.cosine + 0.35 * lex.bm25 + 0.2 * bigramOverlap;
      return {
        sourceId: sent.sourceId,
        sourceTitle: sent.sourceTitle,
        sourceKey: sent.sourceKey,
        sentence: sent.text,
        bm25Score: Number(lex.bm25.toFixed(3)),
        cosineScore: Number(lex.cosine.toFixed(3)),
        bigramOverlap: Number(bigramOverlap.toFixed(3)),
        combinedScore: Number(combinedScore.toFixed(3)),
        fromLinkedCitation: linkedSourceIds.has(sent.sourceId),
      };
    });

    // Prefer evidence from explicitly cited sources if citations are resolved
    const linkedMatches = ranked
      .filter((m) => m.fromLinkedCitation)
      .sort((a, b) => b.combinedScore - a.combinedScore);
    const allSorted = [...ranked].sort((a, b) => b.combinedScore - a.combinedScore);

    const bestEvidence =
      linkedMatches.length > 0 && linkedMatches[0].combinedScore >= 0.08
        ? linkedMatches[0]
        : allSorted[0];

    const alternativeEvidence = allSorted
      .filter((m) => m !== bestEvidence && m.combinedScore >= 0.1)
      .slice(0, 2);

    const claimNums = extractNumericTokens(claim.text);
    const hasDanglingCitation = claim.citations.some((c) => c.resolvedSourceId === null);

    if (!bestEvidence || bestEvidence.combinedScore < 0.14) {
      return {
        verdict: 'UNSUPPORTED',
        confidence: 0.84,
        bestEvidence: bestEvidence && bestEvidence.combinedScore > 0.04 ? bestEvidence : null,
        alternativeEvidence,
        numericComparisons: claimNums.map((n) => ({
          claimValue: n,
          sourceValue: null,
          status: 'UNVERIFIED',
          note: `No sufficiently overlapping source sentence found to verify "${n.raw}".`,
        })),
        polarityConflict: null,
        rationale: hasDanglingCitation
          ? 'Cited reference could not be resolved in Sources, and no matching evidence was found.'
          : 'Insufficient lexical and semantic overlap with any provided source passage.',
      };
    }

    const sourceNums = extractNumericTokens(bestEvidence.sentence);
    const numericComparisons = compareNumbers(claimNums, sourceNums);
    const hasNumericMismatch = numericComparisons.some((nc) => nc.status === 'MISMATCH');
    const hasUnverifiedNumber = numericComparisons.some((nc) => nc.status === 'UNVERIFIED');
    const polarityConflict = detectPolarityConflict(claim.text, bestEvidence.sentence);

    if (polarityConflict || hasNumericMismatch) {
      const reasons: string[] = [];
      if (polarityConflict) reasons.push(polarityConflict);
      if (hasNumericMismatch) {
        const mm = numericComparisons.find((nc) => nc.status === 'MISMATCH');
        if (mm) reasons.push(mm.note);
      }
      return {
        verdict: 'CONTRADICTED',
        confidence: Math.min(0.95, 0.65 + bestEvidence.combinedScore * 0.4),
        bestEvidence,
        alternativeEvidence,
        numericComparisons,
        polarityConflict,
        rationale: reasons.join(' '),
      };
    }

    // If cited source exists and matched strongly without contradiction
    const isCitedAndResolved = linkedSourceIds.size > 0 && bestEvidence.fromLinkedCitation;

    if (
      bestEvidence.combinedScore >= 0.34 &&
      !hasUnverifiedNumber &&
      !hasDanglingCitation &&
      (isCitedAndResolved || claim.citations.length === 0)
    ) {
      // Uncited strong match gets downgraded to PARTIAL unless it has a linked citation
      if (claim.citations.length === 0) {
        return {
          verdict: 'PARTIAL',
          confidence: Math.min(0.88, 0.55 + bestEvidence.combinedScore * 0.4),
          bestEvidence,
          alternativeEvidence,
          numericComparisons,
          polarityConflict: null,
          rationale: `Substantive overlap found in ${bestEvidence.sourceKey} (${bestEvidence.sourceTitle}), but the sentence lacks an explicit inline citation.`,
        };
      }
      return {
        verdict: 'SUPPORTED',
        confidence: Math.min(0.96, 0.6 + bestEvidence.combinedScore * 0.45),
        bestEvidence,
        alternativeEvidence,
        numericComparisons,
        polarityConflict: null,
        rationale: `Claim aligns with ${bestEvidence.sourceKey} (${bestEvidence.sourceTitle}) across lexical overlap and quantitative checks.`,
      };
    }

    const partialReasons: string[] = [];
    if (hasDanglingCitation) partialReasons.push('contains an unresolved citation');
    if (hasUnverifiedNumber) partialReasons.push('includes figures not verified in the matched snippet');
    if (claim.citations.length === 0) partialReasons.push('lacks an inline citation');
    if (bestEvidence.combinedScore < 0.34) partialReasons.push('only partially overlaps the matched source passage');

    return {
      verdict: 'PARTIAL',
      confidence: Math.min(0.85, 0.5 + bestEvidence.combinedScore * 0.4),
      bestEvidence,
      alternativeEvidence,
      numericComparisons,
      polarityConflict: null,
      rationale: `Matched ${bestEvidence.sourceKey} (${Math.round(bestEvidence.combinedScore * 100)}% similarity), but ${partialReasons.join('; ')}.`,
    };
  }
}
