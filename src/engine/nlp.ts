const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'where', 'while',
  'of', 'at', 'by', 'for', 'with', 'about', 'against', 'between', 'into', 'through',
  'during', 'before', 'after', 'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out',
  'on', 'off', 'over', 'under', 'again', 'further', 'once', 'here', 'there', 'all', 'any',
  'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only',
  'own', 'same', 'so', 'than', 'too', 'very', 'can', 'will', 'just', 'should', 'now',
  'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'having',
  'do', 'does', 'did', 'doing', 'this', 'that', 'these', 'those', 'it', 'its', 'they',
  'them', 'their', 'we', 'our', 'you', 'your', 'he', 'she', 'his', 'her', 'as', 'which',
  'who', 'whom', 'what', 'whose', 'also', 'however', 'therefore', 'thus', 'hence', 'et', 'al'
]);

export interface SentenceSpan {
  text: string;
  start: number;
  end: number;
}

/**
 * Light Porter-inspired stemmer for English inflections so lexical overlap
 * works robustly across plurals, past tenses, and nominalizations.
 */
export function stemWord(word: string): string {
  if (word.length <= 3) return word;
  let w = word;
  if (w.endsWith('ies') && w.length > 4) {
    w = `${w.slice(0, -3)}y`;
  } else if (w.endsWith('sses') && w.length > 5) {
    w = w.slice(0, -2);
  } else if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) {
    w = w.slice(0, -1);
  }

  if (w.endsWith('ational') && w.length > 8) {
    w = `${w.slice(0, -5)}e`;
  } else if (w.endsWith('ization') && w.length > 8) {
    w = `${w.slice(0, -5)}e`;
  } else if (w.endsWith('ingly') && w.length > 6) {
    w = w.slice(0, -5);
  } else if (w.endsWith('edly') && w.length > 5) {
    w = w.slice(0, -4);
  } else if (w.endsWith('ment') && w.length > 6) {
    w = w.slice(0, -4);
  } else if (w.endsWith('ness') && w.length > 6) {
    w = w.slice(0, -4);
  } else if (w.endsWith('ing') && w.length > 5) {
    w = w.slice(0, -3);
  } else if (w.endsWith('ed') && w.length > 4) {
    w = w.slice(0, -2);
  } else if (w.endsWith('ly') && w.length > 4) {
    w = w.slice(0, -2);
  }
  return w;
}

export function tokenize(text: string, removeStopwords = true): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/\[[0-9,\s-]+\]/g, ' ')
    .replace(/\([^)]*\d{4}[^)]*\)/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9.%$-]+/g, ' ');

  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const tok of rawTokens) {
    const stripped = tok.replace(/^[.-]+|[.-]+$/g, '');
    if (!stripped) continue;
    if (removeStopwords && STOPWORDS.has(stripped)) continue;
    out.push(stemWord(stripped));
  }
  return out;
}

export function bigrams(tokens: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    set.add(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return set;
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

const ABBREV_PROTECT = /\b(?:Dr|Mr|Mrs|Ms|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|et al|Fig|Eq|No|Vol|U\.S|U\.K)\./gi;

/**
 * Splits prose into sentence spans while preserving exact character offsets
 * and protecting common abbreviations and decimal numbers.
 */
export function splitSentencesWithSpans(text: string): SentenceSpan[] {
  if (!text.trim()) return [];

  const masked = text
    .replace(ABBREV_PROTECT, (m) => m.slice(0, -1) + '\u0000')
    .replace(/(\d)\.(\d)/g, '$1\u0001$2');

  const spans: SentenceSpan[] = [];
  const regex = /[^\n]+?(?:[.!?](?=\s|$)|(?=\n)|$)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(masked)) !== null) {
    const rawSlice = text.slice(match.index, match.index + match[0].length);
    const trimmedLeading = rawSlice.length - rawSlice.trimStart().length;
    const trimmed = rawSlice.trim();
    if (!trimmed) continue;
    const start = match.index + trimmedLeading;
    const end = start + trimmed.length;
    spans.push({ text: trimmed, start, end });
  }

  return spans;
}

export interface CorpusDoc {
  id: string;
  tokens: string[];
  tf: Map<string, number>;
}

/**
 * Computes BM25 + TF-IDF cosine similarity across a set of corpus sentences.
 */
export class LexicalIndex {
  private readonly docs: CorpusDoc[] = [];
  private readonly df = new Map<string, number>();
  private readonly avgLen: number;

  constructor(sentences: { id: string; text: string }[]) {
    let totalLen = 0;
    for (const s of sentences) {
      const tokens = tokenize(s.text);
      const tf = new Map<string, number>();
      for (const tok of tokens) {
        tf.set(tok, (tf.get(tok) ?? 0) + 1);
      }
      for (const uniqueTok of tf.keys()) {
        this.df.set(uniqueTok, (this.df.get(uniqueTok) ?? 0) + 1);
      }
      this.docs.push({ id: s.id, tokens, tf });
      totalLen += tokens.length;
    }
    this.avgLen = this.docs.length > 0 ? Math.max(1, totalLen / this.docs.length) : 1;
  }

  score(queryText: string): Map<string, { bm25: number; cosine: number }> {
    const qTokens = tokenize(queryText);
    const qTf = new Map<string, number>();
    for (const tok of qTokens) {
      qTf.set(tok, (qTf.get(tok) ?? 0) + 1);
    }

    const N = Math.max(1, this.docs.length);
    const k1 = 1.5;
    const b = 0.75;

    const qVec = new Map<string, number>();
    let qNormSq = 0;
    for (const [tok, freq] of qTf.entries()) {
      const df = this.df.get(tok) ?? 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const w = (1 + Math.log(freq)) * idf;
      qVec.set(tok, w);
      qNormSq += w * w;
    }
    const qNorm = Math.sqrt(qNormSq);

    const results = new Map<string, { bm25: number; cosine: number }>();
    const maxPossibleBm25 = Math.max(
      1,
      Array.from(qTf.keys()).reduce((acc, tok) => {
        const df = this.df.get(tok) ?? 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        return acc + idf * (k1 + 1);
      }, 0)
    );

    for (const doc of this.docs) {
      let bm25Raw = 0;
      let dot = 0;
      let dNormSq = 0;

      for (const [tok, freq] of doc.tf.entries()) {
        const df = this.df.get(tok) ?? 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const dWeight = (1 + Math.log(freq)) * idf;
        dNormSq += dWeight * dWeight;
        const qWeight = qVec.get(tok);
        if (qWeight !== undefined) {
          dot += qWeight * dWeight;
          const tfNorm = (freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (doc.tokens.length / this.avgLen)));
          bm25Raw += idf * tfNorm;
        }
      }

      const dNorm = Math.sqrt(dNormSq);
      const cosine = qNorm > 0 && dNorm > 0 ? dot / (qNorm * dNorm) : 0;
      const bm25 = Math.min(1, bm25Raw / maxPossibleBm25);
      results.set(doc.id, { bm25, cosine });
    }

    return results;
  }
}
