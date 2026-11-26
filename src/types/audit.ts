export type ClaimVerdict = 'SUPPORTED' | 'PARTIAL' | 'UNSUPPORTED' | 'CONTRADICTED';

export type ClaimKind = 'QUANTITATIVE' | 'CAUSAL' | 'FACTUAL' | 'POLICY';

export type CitationFormat = 'NUMERIC' | 'AUTHOR_YEAR' | 'URL' | 'DOI' | 'ARXIV';

export interface CitationRef {
  raw: string;
  key: string;
  format: CitationFormat;
  resolvedSourceId: string | null;
}

export interface SourceDocument {
  id: string;
  citationKey: string;
  title: string;
  authors?: string;
  year?: string;
  url?: string;
  excerpt: string;
}

export interface NumericToken {
  raw: string;
  value: number;
  unit: string;
  isPercentage: boolean;
  isCurrency: boolean;
  isYear: boolean;
}

export interface NumericComparison {
  claimValue: NumericToken;
  sourceValue: NumericToken | null;
  status: 'MATCH' | 'MISMATCH' | 'UNVERIFIED';
  note: string;
}

export type ResponsibleFlagType =
  | 'EPISTEMIC_OVERCLAIM'
  | 'CAUSAL_LEAP'
  | 'UNCITED_STATISTIC'
  | 'DANGLING_CITATION'
  | 'POLARITY_CONFLICT'
  | 'NUMERIC_MISMATCH'
  | 'SENSATIONAL_FRAMING';

export type FlagSeverity = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ResponsibleFlag {
  type: ResponsibleFlagType;
  severity: FlagSeverity;
  phrase: string;
  explanation: string;
}

export interface EvidenceMatch {
  sourceId: string;
  sourceTitle: string;
  sourceKey: string;
  sentence: string;
  bm25Score: number;
  cosineScore: number;
  bigramOverlap: number;
  combinedScore: number;
  fromLinkedCitation: boolean;
}

export interface AuditedClaim {
  id: string;
  index: number;
  text: string;
  start: number;
  end: number;
  kind: ClaimKind;
  isCheckworthy: boolean;
  citations: CitationRef[];
  verdict: ClaimVerdict;
  confidence: number;
  bestEvidence: EvidenceMatch | null;
  alternativeEvidence: EvidenceMatch[];
  numericComparisons: NumericComparison[];
  polarityConflict: string | null;
  flags: ResponsibleFlag[];
  suggestedRewrite: string | null;
  rationale: string;
}

export interface AuditMetrics {
  totalSentences: number;
  checkworthyClaims: number;
  supportedCount: number;
  partialCount: number;
  unsupportedCount: number;
  contradictedCount: number;
  danglingCitations: string[];
  groundingScore: number;
  citationIntegrityScore: number;
  epistemicCalibrationScore: number;
  numericFidelityScore: number;
  trustIndex: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
}

export interface AuditReport {
  timestamp: string;
  documentText: string;
  sources: SourceDocument[];
  claims: AuditedClaim[];
  metrics: AuditMetrics;
  topRecommendations: string[];
}

export type AIProviderMode = 'LOCAL_NLP' | 'CHROME_PROMPT_API' | 'BYOK_OPENAI';

export interface AICritiqueConfig {
  mode: AIProviderMode;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
}

export interface AICritiqueResult {
  providerLabel: string;
  summary: string;
  suggestedEdit: string;
  caveat: string;
}
