import type { ExamDetail, ExamSummary } from '@/types';
import { getMockExamBySlug, getMockExamSummaries } from '@/lib/mocks/data';
import { ApiError, apiClient } from './client';
import { USE_MOCKS } from './config';

const EXAM_ISR_SECONDS = 300;

export async function getExams(): Promise<ExamSummary[]> {
  if (USE_MOCKS) {
    return getMockExamSummaries();
  }

  return apiClient.get<ExamSummary[]>('/api/v1/exams', {
    skipAuth: true,
    next: { revalidate: EXAM_ISR_SECONDS, tags: ['exams'] },
    timeoutMs: 10_000,
  });
}

export async function getExamBySlug(slug: string): Promise<ExamDetail | null> {
  if (USE_MOCKS) {
    return getMockExamBySlug(slug);
  }

  try {
    const detail = await apiClient.get<ExamDetail>(`/api/v1/exams/${encodeURIComponent(slug)}`, {
      skipAuth: true,
      next: { revalidate: EXAM_ISR_SECONDS, tags: ['exams', `exam:${slug}`] },
      timeoutMs: 10_000,
    });
    return {
      ...detail,
      documentSpecs: detail.documentSpecs ?? [],
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function getExamSlugsForStaticParams(): Promise<string[]> {
  if (USE_MOCKS) {
    return getMockExamSummaries().map((exam) => exam.slug);
  }

  try {
    const exams = await getExams();
    return exams.map((exam) => exam.slug);
  } catch {
    // Allow dynamic ISR generation on first request if backend is unreachable at build time.
    return [];
  }
}
