import type { SourceDocument } from '../types/audit';

export interface SampleWorkspace {
  id: string;
  label: string;
  domain: string;
  description: string;
  documentText: string;
  sources: SourceDocument[];
}

export const SAMPLE_WORKSPACES: SampleWorkspace[] = [
  {
    id: 'healthcare-triage',
    label: 'Healthcare AI Triage Brief',
    domain: 'Healthcare & Responsible AI',
    description: 'Clinical deployment draft with a numeric inflation error, polarity reversal, and epistemic overclaiming.',
    documentText:
      'Ambient clinical documentation tools reduced physician charting time by 41% across multi-site outpatient clinics in 2025 [1]. ' +
      'Furthermore, automated sepsis triage alerts eliminated all missed ICU transfers and proved beyond doubt that autonomous scoring guarantees zero patient harm [2]. ' +
      'However, diagnostic LLM prompts showed a 68% accuracy rate when evaluating rare pediatric presentations without specialist review [3]. ' +
      'Deployment teams must audit demographic drift quarterly because unmonitored models increase diagnostic disparities by 27% across rural clinics [4].',
    sources: [
      {
        id: 'src-hc-1',
        citationKey: '[1]',
        title: 'Multi-Center Ambient Scribes Evaluation (JAMA Netw Open)',
        authors: 'Patel et al.',
        year: '2025',
        url: 'https://example.org/ambient-scribes-2025',
        excerpt:
          'In a 2025 multi-site outpatient evaluation, ambient clinical documentation tools reduced physician charting time by 41% compared with baseline manual entry.',
      },
      {
        id: 'src-hc-2',
        citationKey: '[2]',
        title: 'Retrospective Audit of Automated Sepsis Triage Alerts',
        authors: 'Nguyen & Brooks',
        year: '2025',
        url: 'https://example.org/sepsis-triage-audit',
        excerpt:
          'Automated sepsis triage alerts did not eliminate missed ICU transfers and showed no significant mortality difference when deployed without bedside nurse verification.',
      },
      {
        id: 'src-hc-3',
        citationKey: '[3]',
        title: 'Benchmarking Clinical LLMs on Rare Pediatric Cases',
        authors: 'Alvarez et al.',
        year: '2025',
        url: 'https://example.org/pediatric-llm-bench',
        excerpt:
          'Without specialist clinician review, diagnostic LLM prompts achieved a 52% accuracy rate on rare pediatric presentations, highlighting the need for human oversight.',
      },
    ],
  },
  {
    id: 'climate-grid',
    label: 'Clean Energy Grid Policy Memo',
    domain: 'Sustainability & Energy',
    description: 'Grid decarbonization memo demonstrating supported stats alongside an uncited metric and a causal leap.',
    documentText:
      'Utility-scale battery storage deployments grew by 82% globally in 2024 as lithium-iron-phosphate pack costs fell [1]. ' +
      'Grid-forming inverters increased renewable curtailment by 14% during peak spring solar hours [2]. ' +
      'Dynamic line ratings always prevent transmission congestion and immediately double regional wind capacity. ' +
      'Public utilities saved $4.2 billion in peak peaker-plant fuel expenses across three interconnected regions [3].',
    sources: [
      {
        id: 'src-cl-1',
        citationKey: '[1]',
        title: 'Global Grid Storage Outlook 2024',
        authors: 'IEA Energy Storage Division',
        year: '2024',
        url: 'https://example.org/storage-outlook-2024',
        excerpt:
          'Utility-scale battery storage deployments grew by 82% globally in 2024, driven by falling lithium-iron-phosphate pack costs.',
      },
      {
        id: 'src-cl-2',
        citationKey: '[2]',
        title: 'Grid-Forming Inverters Field Trial Report',
        authors: 'Chen et al.',
        year: '2024',
        url: 'https://example.org/grid-forming-trial',
        excerpt:
          'During peak spring solar hours, grid-forming inverters decreased renewable curtailment by 14% by stabilizing short-circuit fault levels.',
      },
      {
        id: 'src-cl-3',
        citationKey: '[3]',
        title: 'Interregional Utility Fuel Savings Ledger',
        authors: 'DOE Grid Modernization Lab',
        year: '2025',
        url: 'https://example.org/fuel-savings-2025',
        excerpt:
          'Across three interconnected regions, public utilities saved $4.2 billion in peak peaker-plant fuel expenses after deploying battery dispatch.',
      },
    ],
  },
  {
    id: 'edtech-tutor',
    label: 'EdTech AI Tutoring Review',
    domain: 'Education & Productivity',
    description: 'Literature review using author-year citations showing how calibrated claims score high.',
    documentText:
      'Scaffolded Socratic AI hints improved undergraduate debugging completion rates by 29% in introductory computer science labs (Rivera, 2025). ' +
      'Students who received step-by-step explanations rather than direct code solutions retained 22% more concepts on delayed post-tests (Kim & Okafor, 2024). ' +
      'However, unmoderated AI chatbots occasionally generate plausible but syntactically invalid API examples when documentation shifts (Rivera, 2025).',
    sources: [
      {
        id: 'src-ed-1',
        citationKey: '(Rivera, 2025)',
        title: 'Socratic AI Hints in Introductory CS Labs',
        authors: 'Rivera',
        year: '2025',
        url: 'https://example.org/socratic-cs-2025',
        excerpt:
          'Scaffolded Socratic AI hints improved undergraduate debugging completion rates by 29% in introductory computer science labs. Unmoderated AI chatbots occasionally generate plausible but syntactically invalid API examples when library documentation shifts.',
      },
      {
        id: 'src-ed-2',
        citationKey: '(Kim & Okafor, 2024)',
        title: 'Delayed Retention Under Guided AI Feedback',
        authors: 'Kim & Okafor',
        year: '2024',
        url: 'https://example.org/guided-ai-retention',
        excerpt:
          'Students receiving step-by-step explanations rather than direct code solutions retained 22% more concepts on delayed post-tests.',
      },
    ],
  },
];
