import type { CitationRef, ClaimKind, SourceDocument } from '../types/audit';
import { splitSentencesWithSpans } from './nlp';

export interface ExtractedClaim {
  id: string;
  index: number;
  text: string;
  start: number;
  end: number;
  kind: ClaimKind;
  isCheckworthy: boolean;
  citations: CitationRef[];
}

const QUANTITATIVE_PATTERN =
  /(?:\b\d+(?:,\d{3})*(?:\.\d+)?\s*(?:%|(?:percent|percentage|x|times|fold|million|billion|thousand|mg|kg|ms|sec|seconds|minutes|hours|days|years|GW|MW|kW|TWh|USD)\b)|(?:\$\s*\d+(?:,\d{3})*(?:\.\d+)?(?:\s*[MBK])?))/i;

const CAUSAL_PATTERN =
  /\b(?:causes?|caused|causing|leads?\s+to|led\s+to|results?\s+in|resulted\s+in|reduces?|reduced|reducing|increases?|increased|increasing|improves?|improved|improving|eliminates?|eliminated|prevents?|prevented|drives?|driven\s+by|proves?|proven|demonstrates?|demonstrated)\b/i;

const POLICY_PATTERN = /\b(?:must|should|requires?|recommended|mandates?|needs?\s+to)\b/i;

const FACTUAL_VERB_PATTERN =
  /\b(?:is|are|was|were|has|have|had|found|reported|showed|shown|observed|estimated|measured|accounts?\s+for|outperforms?|achieves?|reaches?|exceeds?)\b/i;

const TRANSITIONAL_ONLY_PATTERN =
  /^(?:in conclusion|to summarize|overall|in summary|furthermore|moreover|additionally|first|second|third|finally|next|let us|here we|this paper|this brief|this report)\b/i;

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/^\(|\)$/g, '').replace(/\s+/g, ' ');
}

function matchSource(rawKey: string, format: CitationRef['format'], sources: SourceDocument[]): string | null {
  const norm = normalizeKey(rawKey);
  for (const src of sources) {
    const srcNorm = normalizeKey(src.citationKey);
    if (srcNorm === norm) return src.id;
    if (format === 'NUMERIC' && srcNorm.replace(/\D/g, '') === norm.replace(/\D/g, '') && norm.replace(/\D/g, '') !== '') {
      return src.id;
    }
    if (format === 'URL' && src.url && src.url.toLowerCase().includes(norm)) {
      return src.id;
    }
    if (format === 'DOI' && (src.url?.toLowerCase().includes(norm) || src.excerpt.toLowerCase().includes(norm))) {
      return src.id;
    }
    if (format === 'ARXIV' && (src.url?.toLowerCase().includes(norm) || src.citationKey.toLowerCase().includes(norm))) {
      return src.id;
    }
    if (format === 'AUTHOR_YEAR') {
      const surname = norm.split(/[\s,]+/)[0];
      const yearMatch = norm.match(/\b(19|20)\d{2}[a-z]?\b/);
      const year = yearMatch?.[0];
      if (
        surname &&
        year &&
        src.authors?.toLowerCase().includes(surname) &&
        src.year?.includes(year)
      ) {
        return src.id;
      }
      if (surname && year && srcNorm.includes(surname) && srcNorm.includes(year)) {
        return src.id;
      }
    }
  }
  return null;
}

export function extractCitations(sentence: string, sources: SourceDocument[]): CitationRef[] {
  const refs: CitationRef[] = [];
  const seen = new Set<string>();

  const addRef = (raw: string, key: string, format: CitationRef['format']) => {
    const dedupKey = `${format}:${key}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    refs.push({
      raw,
      key,
      format,
      resolvedSourceId: matchSource(key, format, sources),
    });
  };

  // Numeric brackets like [1] or [1, 2] or [1-3]
  const numericRegex = /\[([0-9,\s-]+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = numericRegex.exec(sentence)) !== null) {
    const parts = m[1].split(',').map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
      if (range) {
        const start = Number(range[1]);
        const end = Math.min(start + 10, Number(range[2]));
        for (let n = start; n <= end; n++) {
          addRef(`[${n}]`, `[${n}]`, 'NUMERIC');
        }
      } else if (/^\d+$/.test(part)) {
        addRef(`[${part}]`, `[${part}]`, 'NUMERIC');
      }
    }
  }

  // Author-year citations like (Smith, 2024) or (Smith et al., 2023)
  const authorYearRegex = /\(([A-Z][A-Za-z'-]+(?:\s+(?:et\s+al\.|&|and)\s*[A-Z]?[A-Za-z'-]*)*,\s*(?:19|20)\d{2}[a-z]?)\)/g;
  while ((m = authorYearRegex.exec(sentence)) !== null) {
    addRef(m[0], `(${m[1]})`, 'AUTHOR_YEAR');
  }

  // URLs
  const urlRegex = /https?:\/\/[^\s)\]]+/g;
  while ((m = urlRegex.exec(sentence)) !== null) {
    const cleanUrl = m[0].replace(/[.,;]+$/, '');
    addRef(cleanUrl, cleanUrl, 'URL');
  }

  // DOIs
  const doiRegex = /\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+\b/g;
  while ((m = doiRegex.exec(sentence)) !== null) {
    const cleanDoi = m[0].replace(/[.,;]+$/, '');
    addRef(cleanDoi, cleanDoi, 'DOI');
  }

  // arXiv IDs
  const arxivRegex = /\barXiv:\d{4}\.\d{4,5}(?:v\d+)?\b/gi;
  while ((m = arxivRegex.exec(sentence)) !== null) {
    addRef(m[0], m[0], 'ARXIV');
  }

  return refs;
}

export function classifyClaimKind(sentence: string): { kind: ClaimKind; isCheckworthy: boolean } {
  const trimmed = sentence.trim();
  if (trimmed.endsWith('?') || trimmed.length < 18) {
    return { kind: 'FACTUAL', isCheckworthy: false };
  }
  if (/^#{1,6}\s/.test(trimmed)) {
    return { kind: 'FACTUAL', isCheckworthy: false };
  }

  const hasQuant = QUANTITATIVE_PATTERN.test(trimmed);
  const hasCausal = CAUSAL_PATTERN.test(trimmed);
  const hasPolicy = POLICY_PATTERN.test(trimmed);
  const hasFactualVerb = FACTUAL_VERB_PATTERN.test(trimmed);
  const wordCount = trimmed.split(/\s+/).length;

  if (TRANSITIONAL_ONLY_PATTERN.test(trimmed) && !hasQuant && !hasCausal && wordCount < 14) {
    return { kind: 'FACTUAL', isCheckworthy: false };
  }

  if (hasQuant) return { kind: 'QUANTITATIVE', isCheckworthy: true };
  if (hasCausal) return { kind: 'CAUSAL', isCheckworthy: true };
  if (hasPolicy) return { kind: 'POLICY', isCheckworthy: wordCount >= 8 };
  if (hasFactualVerb && wordCount >= 7) return { kind: 'FACTUAL', isCheckworthy: true };

  return { kind: 'FACTUAL', isCheckworthy: false };
}

export function extractClaims(documentText: string, sources: SourceDocument[]): ExtractedClaim[] {
  const spans = splitSentencesWithSpans(documentText);
  const claims: ExtractedClaim[] = [];

  spans.forEach((span, idx) => {
    const citations = extractCitations(span.text, sources);
    const { kind, isCheckworthy } = classifyClaimKind(span.text);
    const checkworthy = isCheckworthy || citations.length > 0;
    claims.push({
      id: `claim-${idx + 1}`,
      index: idx + 1,
      text: span.text,
      start: span.start,
      end: span.end,
      kind,
      isCheckworthy: checkworthy,
      citations,
    });
  });

  return claims;
}
