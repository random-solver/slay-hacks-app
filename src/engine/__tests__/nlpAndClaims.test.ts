import { describe, expect, it } from 'vitest';
import { splitSentencesWithSpans, stemWord, tokenize, LexicalIndex } from '../nlp';
import { classifyClaimKind, extractCitations, extractClaims } from '../claimExtractor';
import type { SourceDocument } from '../../types/audit';

const SOURCES: SourceDocument[] = [
  {
    id: 's1',
    citationKey: '[1]',
    title: 'Clinical Scribe Study',
    authors: 'Patel et al.',
    year: '2025',
    url: 'https://example.org/scribe',
    excerpt: 'Charting time fell by 41%.',
  },
  {
    id: 's2',
    citationKey: '(Rivera, 2025)',
    title: 'Socratic Tutoring',
    authors: 'Rivera',
    year: '2025',
    url: 'https://arxiv.org/abs/2501.00123',
    excerpt: 'Debugging completion improved by 29%.',
  },
];

describe('NLP utilities', () => {
  it('preserves abbreviations and decimal numbers when splitting sentences', () => {
    const text = 'Dr. Smith reported a 3.2% gain in U.S. clinics. Next, outcomes stabilized.';
    const spans = splitSentencesWithSpans(text);
    expect(spans).toHaveLength(2);
    expect(spans[0].text).toBe('Dr. Smith reported a 3.2% gain in U.S. clinics.');
    expect(text.slice(spans[0].start, spans[0].end)).toBe(spans[0].text);
    expect(spans[1].text).toBe('Next, outcomes stabilized.');
  });

  it('stems inflections and removes stopwords', () => {
    expect(stemWord('deployments')).toBe('deploy');
    expect(stemWord('reducing')).toBe('reduc');
    const tokens = tokenize('The deployments are reducing errors by 41% [1].');
    expect(tokens).not.toContain('the');
    expect(tokens).not.toContain('are');
    expect(tokens).toContain('41%');
  });

  it('ranks matching source sentences higher in LexicalIndex', () => {
    const index = new LexicalIndex([
      { id: 'a', text: 'Ambient scribes reduced physician charting time by 41%.' },
      { id: 'b', text: 'Solar inverters stabilized grid voltage during spring.' },
    ]);
    const scores = index.score('Physicians saved 41% charting time using ambient scribes.');
    expect(scores.get('a')!.cosine).toBeGreaterThan(scores.get('b')!.cosine);
    expect(scores.get('a')!.bm25).toBeGreaterThan(scores.get('b')!.bm25);
  });
});

describe('Claim and Citation extraction', () => {
  it('resolves numeric, range, author-year, and URL citations and marks missing ones dangling', () => {
    const cits = extractCitations(
      'Findings [1, 3] and (Rivera, 2025) plus https://example.org/scribe support the claim.',
      SOURCES
    );
    const keys = cits.map((c) => `${c.key}:${c.resolvedSourceId ?? 'NULL'}`);
    expect(keys).toContain('[1]:s1');
    expect(keys).toContain('[3]:NULL');
    expect(keys).toContain('(Rivera, 2025):s2');
    expect(keys).toContain('https://example.org/scribe:s1');
  });

  it('expands bracketed citation ranges like [1-2]', () => {
    const cits = extractCitations('Multi-study evidence [1-2] confirms consistency.', SOURCES);
    expect(cits.map((c) => c.key)).toEqual(['[1]', '[2]']);
  });

  it('classifies quantitative, causal, policy, and transitional sentences accurately', () => {
    expect(classifyClaimKind('Charting time decreased by 41% across five clinics.')).toEqual({
      kind: 'QUANTITATIVE',
      isCheckworthy: true,
    });
    expect(classifyClaimKind('Automated alerts caused fewer ICU transfers across hospitals.')).toEqual({
      kind: 'CAUSAL',
      isCheckworthy: true,
    });
    expect(classifyClaimKind('In conclusion.')).toEqual({
      kind: 'FACTUAL',
      isCheckworthy: false,
    });
  });

  it('returns accurate character offsets for extracted claims', () => {
    const doc = 'Ambient scribes reduced charting time by 41% [1]. Overall, adoption grew.';
    const claims = extractClaims(doc, SOURCES);
    expect(claims).toHaveLength(2);
    expect(doc.slice(claims[0].start, claims[0].end)).toBe(claims[0].text);
    expect(claims[0].citations[0].resolvedSourceId).toBe('s1');
  });
});
