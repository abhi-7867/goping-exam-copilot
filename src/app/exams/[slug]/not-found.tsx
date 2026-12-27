import Link from 'next/link';
import { BookOpenCheck } from 'lucide-react';

export default function ExamNotFound() {
  return (
    <div className="mx-auto my-12 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-800">
        <BookOpenCheck className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">Exam notification not found</h1>
      <p className="mt-2 text-sm text-slate-600">
        This exam slug is not in the active index yet or the recruitment cycle may have been archived.
      </p>
      <Link
        href="/exams"
        className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-800 px-5 text-sm font-semibold text-white hover:bg-brand-900"
      >
        Browse Active Exams
      </Link>
    </div>
  );
}
