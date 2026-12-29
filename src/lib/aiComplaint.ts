import type { ComplaintAnalysis, ComplaintCategory, PriorityLevel } from '../types';

const HF_LABELS: Record<ComplaintCategory, string> = {
  overcharging: 'overcharging and excessive fare demand',
  refusal_of_service: 'refusal to provide auto rickshaw ride',
  harassment: 'verbal abuse, intimidation, or harassment',
  lost_property: 'lost or forgotten personal belongings',
  unsafe_driving: 'rash, reckless, or unsafe driving',
  other: 'general transport grievance',
};

const DEPARTMENT_MAP: Record<ComplaintCategory, string> = {
  overcharging: 'Fare Compliance & Weights/Measures Cell',
  refusal_of_service: 'Traffic Enforcement Unit',
  harassment: 'Passenger Safety & Women/Senior Desk',
  lost_property: 'Lost & Found Coordination Desk',
  unsafe_driving: 'Road Safety & Traffic Police Squad',
  other: 'General Transport Grievance Cell',
};

const KEYWORD_RULES: {
  category: ComplaintCategory;
  keywords: string[];
  department: string;
}[] = [
  {
    category: 'harassment',
    keywords: ['harass', 'threat', 'abuse', 'shout', 'scold', 'misbehav', 'unsafe', 'drunk', 'intimidat', 'elderly', 'grandmother', 'woman', 'ಬೈದ', 'ಬೆದರಿಕೆ', 'ಕಿರುಕುಳ', 'ಮಹಿಳೆ', 'ವೃದ್ಧ'],
    department: DEPARTMENT_MAP.harassment,
  },
  {
    category: 'unsafe_driving',
    keywords: ['rash', 'speed', 'accident', 'brake', 'overtake', 'signal', 'red light', 'reckless', 'ವೇಗ', 'ಅಪಘಾತ', 'ನಿರ್ಲಕ್ಷ್ಯ'],
    department: DEPARTMENT_MAP.unsafe_driving,
  },
  {
    category: 'overcharging',
    keywords: ['overcharg', 'extra', 'more money', 'excess', 'double', 'meter', 'not using meter', 'fare', 'rs', '₹', 'demand', 'expensive', 'ಹೆಚ್ಚು', 'ಹಣ', 'ಮೀಟರ್', 'ದರ', 'ದುಬಾರಿ'],
    department: DEPARTMENT_MAP.overcharging,
  },
  {
    category: 'refusal_of_service',
    keywords: ['refus', 'denied', 'would not take', 'cancel', 'no ride', 'turn away', 'decline', 'ನಿರ್ಲಕ್ಷ', 'ನಿರಾಕರ', 'ಬರುವುದಿಲ್ಲ', 'ಹೋಗುವುದಿಲ್ಲ'],
    department: DEPARTMENT_MAP.refusal_of_service,
  },
  {
    category: 'lost_property',
    keywords: ['lost', 'forgot', 'left behind', 'bag', 'phone', 'wallet', 'umbrella', 'medicines', 'keys', 'ಕಳೆದ', 'ಮರೆತ', 'ಬ್ಯಾಗ್', 'ಫೋನ್', 'ಔಷಧ'],
    department: DEPARTMENT_MAP.lost_property,
  },
];

const URGENCY_TERMS = [
  { term: 'threat', label: 'Threat / intimidation reported' },
  { term: 'drunk', label: 'Possible intoxicated driving' },
  { term: 'accident', label: 'Accident or injury mentioned' },
  { term: 'harass', label: 'Harassment indicator' },
  { term: 'hospital', label: 'Hospital / medical transit involved' },
  { term: 'night', label: 'Late-night incident' },
  { term: 'elderly', label: 'Elderly passenger vulnerability' },
  { term: 'grandmother', label: 'Elderly passenger vulnerability' },
  { term: 'senior', label: 'Senior citizen vulnerability' },
  { term: 'child', label: 'Child passenger involved' },
  { term: 'woman', label: 'Women safety priority check' },
  { term: 'medicine', label: 'Medical essentials involved' },
  { term: 'ಬೆದರಿಕೆ', label: 'Threat indicator (Kannada)' },
  { term: 'ಆಸ್ಪತ್ರೆ', label: 'Hospital transit (Kannada)' },
  { term: 'ಅಪಘಾತ', label: 'Accident indicator (Kannada)' },
  { term: 'ವೃದ್ಧ', label: 'Elderly passenger (Kannada)' },
  { term: 'ರಾತ್ರಿ', label: 'Late-night incident (Kannada)' },
];

function buildSummary(text: string, category: ComplaintCategory): string {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (cleaned.length <= 130) {
    return `${cleaned}`;
  }
  const firstSentence = cleaned.split(/[.!?।]/)[0]?.trim() || cleaned.slice(0, 120);
  const label = category.replace(/_/g, ' ');
  return `[${label.toUpperCase()}] ${firstSentence.slice(0, 130)}${firstSentence.length > 130 ? '...' : ''}`;
}

export function classifyComplaintFallback(
  description: string,
  fareDiffPercent?: number,
  explicitCategory?: ComplaintCategory
): ComplaintAnalysis {
  const lower = description.toLowerCase();
  const scores: Record<ComplaintCategory, number> = {
    overcharging: 0,
    refusal_of_service: 0,
    harassment: 0,
    lost_property: 0,
    unsafe_driving: 0,
    other: 0.4,
  };

  for (const rule of KEYWORD_RULES) {
    for (const kw of rule.keywords) {
      if (lower.includes(kw)) {
        scores[rule.category] += rule.category === 'harassment' ? 1.3 : 1;
      }
    }
  }

  if (fareDiffPercent && fareDiffPercent > 15) {
    scores.overcharging += 2.2;
  }

  if (explicitCategory) {
    scores[explicitCategory] += 0.7;
  }

  let bestCategory: ComplaintCategory = 'other';
  let bestScore = 0;
  for (const [cat, score] of Object.entries(scores) as [ComplaintCategory, number][]) {
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  const indicators: string[] = [];
  for (const item of URGENCY_TERMS) {
    if (lower.includes(item.term) && !indicators.includes(item.label)) {
      indicators.push(item.label);
    }
  }
  if (fareDiffPercent && fareDiffPercent >= 50) {
    indicators.push(`Significant fare gap (+${fareDiffPercent.toFixed(0)}%)`);
  }

  let priority: PriorityLevel = 'medium';
  if (
    bestCategory === 'harassment' ||
    indicators.some((i) => i.includes('Threat') || i.includes('Accident') || i.includes('intoxicated'))
  ) {
    priority = 'urgent';
  } else if (
    bestCategory === 'unsafe_driving' ||
    indicators.some((i) => i.includes('Elderly') || i.includes('Hospital') || i.includes('Women')) ||
    (fareDiffPercent && fareDiffPercent >= 50)
  ) {
    priority = 'high';
  } else if (bestCategory === 'lost_property' || bestCategory === 'other') {
    priority = 'low';
  }

  const confidence = Math.min(0.94, Math.max(0.52, Number((0.55 + Math.min(bestScore, 4) * 0.09).toFixed(2))));

  return {
    aiCategory: bestCategory,
    aiSummary: buildSummary(description, bestCategory),
    aiUrgencyIndicators: indicators.length ? indicators : ['No critical urgency keywords detected'],
    aiSuggestedDepartment: DEPARTMENT_MAP[bestCategory],
    aiConfidence: confidence,
    aiSuggestedPriority: priority,
    aiMode: 'demo',
  };
}

export async function analyzeComplaintWithAI(params: {
  description: string;
  fareDiffPercent?: number;
  explicitCategory?: ComplaintCategory;
}): Promise<ComplaintAnalysis> {
  // Always prefer a backend proxy endpoint (VITE_HF_API_ENDPOINT).
  // Never bundle private HF API tokens into production frontend JS.
  const endpoint = (import.meta.env.VITE_HF_API_ENDPOINT as string | undefined)?.trim();

  // Guard: ignore accidental raw hf_ tokens placed in VITE_HF_API_ENDPOINT (must be a URL/proxy path)
  if (endpoint && (endpoint.startsWith('http') || endpoint.startsWith('/'))) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs: params.description,
          parameters: {
            candidate_labels: Object.values(HF_LABELS),
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const topLabel: string | undefined = data?.labels?.[0];
        const topScore: number | undefined = data?.scores?.[0];
        const matchedEntry = (Object.entries(HF_LABELS) as [ComplaintCategory, string][]).find(
          ([, label]) => label === topLabel
        );
        if (matchedEntry && typeof topScore === 'number') {
          const fallback = classifyComplaintFallback(
            params.description,
            params.fareDiffPercent,
            matchedEntry[0]
          );
          return {
            ...fallback,
            aiCategory: matchedEntry[0],
            aiSuggestedDepartment: DEPARTMENT_MAP[matchedEntry[0]],
            aiConfidence: Number(topScore.toFixed(2)),
            aiMode: 'live',
          };
        }
      }
    } catch {
      // Gracefully fall back to deterministic local classifier
    }
  }

  return classifyComplaintFallback(
    params.description,
    params.fareDiffPercent,
    params.explicitCategory
  );
}
