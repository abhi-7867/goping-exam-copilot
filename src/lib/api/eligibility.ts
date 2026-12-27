import type {
  EligibilityExplanationChip,
  ExamEligibilityMatch,
  ExamSubscription,
  ExamSummary,
  NotificationChannel,
  ReservationCategory,
  SubscriptionToggleRequest,
} from '@/types';
import { INITIAL_MOCK_SUBSCRIPTIONS } from '@/lib/mocks/part2-data';
import { normalizeRelaxationEntries } from '@/lib/utils';
import { apiClient } from './client';
import { USE_MOCKS } from './config';

const mockSubscriptionsMemory: ExamSubscription[] = INITIAL_MOCK_SUBSCRIPTIONS.map((s) => ({
  ...s,
  channels: [...s.channels],
}));

export interface CandidateFilterInput {
  dob: string; // YYYY-MM-DD
  category: ReservationCategory;
  highestDegree: string;
  domicileState: string;
}

const DEGREE_RANK: Record<string, number> = {
  '10TH': 1,
  '12TH': 2,
  DIPLOMA: 3,
  GRADUATE_ANY: 4,
  BSC_MATH_STATS: 4,
  BTECH: 4,
  POST_GRADUATE: 5,
};

function computeAgeYears(dob: string, cutoffIso?: string): number | null {
  if (!dob) return null;
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;

  const ref = cutoffIso ? new Date(`${cutoffIso}T00:00:00`) : new Date();
  if (Number.isNaN(ref.getTime())) return null;

  let age = ref.getFullYear() - birth.getFullYear();
  const monthDiff = ref.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && ref.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

function getRelaxationYears(
  exam: ExamSummary,
  category: ReservationCategory,
): number {
  const entries = normalizeRelaxationEntries(exam.eligibilityCfg.relaxation);
  const aliasesByCategory: Record<ReservationCategory, string[]> = {
    GEN: ['UR', 'GEN', 'GENERAL'],
    EWS: ['EWS', 'UR'],
    OBC: ['OBC_NCL', 'OBC'],
    SC: ['SC'],
    ST: ['ST'],
  };
  const aliases = aliasesByCategory[category];
  for (const alias of aliases) {
    const found = entries.find((e) => e.category.toUpperCase() === alias);
    if (found) return found.years;
  }
  return 0;
}

function evaluateDegree(
  candidateDegree: string,
  requiredDegrees: string[],
): { match: boolean; label: string } {
  if (!candidateDegree || requiredDegrees.length === 0) {
    return { match: true, label: 'Degree check pending' };
  }

  const joined = requiredDegrees.join(' ').toLowerCase();
  const rank = DEGREE_RANK[candidateDegree] ?? 0;

  // Determine minimum qualification required by exam
  const requiresPg =
    joined.includes('master’s') ||
    joined.includes("master's") ||
    joined.includes('post graduate');
  const requiresPgExclusive =
    requiresPg && !joined.includes('any discipline') && !joined.includes('4-year bachelor');
  const requiresEngineering =
    joined.includes('engineering') || joined.includes('b.e./b.tech') || joined.includes('diploma');
  const requiresOnly12th =
    joined.includes('12th') && !joined.includes('bachelor') && !joined.includes('degree');
  const requiresGrad =
    joined.includes('bachelor') ||
    joined.includes('graduate') ||
    joined.includes('graduation') ||
    joined.includes('degree from a recognized');

  if (requiresPgExclusive) {
    const ok = candidateDegree === 'POST_GRADUATE';
    return {
      match: ok,
      label: ok ? 'PG degree matches' : 'Degree mismatch (PG required)',
    };
  }

  if (requiresEngineering) {
    const ok =
      candidateDegree === 'DIPLOMA' ||
      candidateDegree === 'BTECH' ||
      candidateDegree === 'BSC_MATH_STATS';
    return {
      match: ok,
      label: ok
        ? 'Technical qualification matches'
        : 'Degree mismatch (Diploma / B.Tech / B.Sc required)',
    };
  }

  if (requiresOnly12th) {
    const ok = rank >= 2;
    return {
      match: ok,
      label: ok ? '10+2 requirement met' : 'Degree mismatch (12th pass required)',
    };
  }

  if (requiresGrad) {
    const ok = rank >= 4;
    return {
      match: ok,
      label: ok ? 'Graduate degree matches' : 'Degree mismatch (Graduation required)',
    };
  }

  return { match: true, label: 'Check specific post degree' };
}

export function evaluateExamEligibility(
  exam: ExamSummary,
  candidate: CandidateFilterInput,
): ExamEligibilityMatch {
  const chips: EligibilityExplanationChip[] = [];
  const candidateAgeYears = computeAgeYears(candidate.dob, exam.eligibilityCfg.ageCutoffDate);
  const relaxationYears = getRelaxationYears(exam, candidate.category);
  const effectiveMaxAge = exam.eligibilityCfg.maxAge + relaxationYears;

  let ageOk = true;
  if (candidateAgeYears === null) {
    chips.push({
      label: `Age ${exam.eligibilityCfg.minAge}–${effectiveMaxAge} yrs (enter DOB to verify)`,
      status: 'INFO',
    });
  } else if (candidateAgeYears < exam.eligibilityCfg.minAge) {
    ageOk = false;
    chips.push({
      label: `Underage (${candidateAgeYears} yrs vs min ${exam.eligibilityCfg.minAge})`,
      status: 'MISMATCH',
    });
  } else if (candidateAgeYears <= exam.eligibilityCfg.maxAge) {
    chips.push({
      label:
        relaxationYears > 0
          ? `Age eligible (${candidateAgeYears} yrs; +${relaxationYears} yr ${candidate.category} buffer)`
          : `Age eligible (${candidateAgeYears} yrs)`,
      status: 'MATCH',
    });
  } else if (candidateAgeYears <= effectiveMaxAge) {
    chips.push({
      label: `Age eligible with +${relaxationYears} yr ${candidate.category} relaxation`,
      status: 'MATCH',
    });
  } else {
    ageOk = false;
    chips.push({
      label: `Overage (${candidateAgeYears} yrs vs max ${effectiveMaxAge} incl. ${candidate.category})`,
      status: 'MISMATCH',
    });
  }

  // Degree check
  const degreeCheck = evaluateDegree(candidate.highestDegree, exam.eligibilityCfg.degrees);
  chips.push({
    label: degreeCheck.label,
    status: degreeCheck.match ? 'MATCH' : 'MISMATCH',
  });

  // Domicile / reservation note
  const domicileText = exam.eligibilityCfg.domicile.toLowerCase();
  if (domicileText.includes('up domicile') && candidate.domicileState && candidate.domicileState !== 'Uttar Pradesh') {
    chips.push({
      label: 'Non-UP domicile: treated as UR (no state relaxation)',
      status: 'INFO',
    });
  } else if (domicileText.includes('all india')) {
    chips.push({
      label: 'All India eligible',
      status: 'MATCH',
    });
  }

  if (exam.correctionOpen) {
    chips.push({
      label: 'Correction window live',
      status: 'INFO',
    });
  }

  return {
    exam,
    eligible: ageOk && degreeCheck.match,
    candidateAgeYears,
    effectiveMaxAge,
    relaxationYears,
    chips,
  };
}

export async function getExamSubscriptions(): Promise<ExamSubscription[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 150));
    return mockSubscriptionsMemory.map((s) => ({ ...s, channels: [...s.channels] }));
  }

  return apiClient.get<ExamSubscription[]>('/api/v1/subscriptions');
}

export async function toggleExamSubscription(
  payload: SubscriptionToggleRequest,
): Promise<ExamSubscription[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 320));
    // Update in-memory list for standalone preview
    const existingIdx = mockSubscriptionsMemory.findIndex((s) => s.examId === payload.examId);
    if (!payload.subscribed || payload.channels.length === 0) {
      if (existingIdx !== -1) {
        mockSubscriptionsMemory.splice(existingIdx, 1);
      }
    } else {
      const updated: ExamSubscription = {
        examId: payload.examId,
        channels: [...payload.channels],
        subscribedAt: new Date().toISOString(),
      };
      if (existingIdx !== -1) {
        mockSubscriptionsMemory[existingIdx] = updated;
      } else {
        mockSubscriptionsMemory.push(updated);
      }
    }
    return mockSubscriptionsMemory.map((s) => ({ ...s, channels: [...s.channels] }));
  }

  return apiClient.post<ExamSubscription[]>('/api/v1/subscriptions', payload);
}

export function getChannelDisplayLabel(channel: NotificationChannel): string {
  switch (channel) {
    case 'WEB_PUSH':
      return 'Web Push';
    case 'EMAIL':
      return 'Email';
    case 'TELEGRAM':
      return 'Telegram';
  }
}
